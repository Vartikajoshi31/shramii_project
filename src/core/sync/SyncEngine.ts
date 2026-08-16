import { IOutboxRepository } from './OutboxRepository';
import { 
  OutboxItem, 
  OutboxItemStatus, 
  OutboxPayload, 
  SyncEngineConfig, 
  SyncStateListener, 
  PunchPayload, 
  IncidentPayload, 
  IncidentPhotoPayload,
  PatrolCheckpointPayload
} from './SyncTypes';

export type HttpSenderFunction = (
  url: string,
  method: string,
  headers: Record<string, string>,
  body: unknown
) => Promise<{ status: number; data: unknown }>;

/**
 * SyncEngine
 * Core Framework-Independent Sync Engine
 * Handles offline outbox processing, exponential backoff with jitter,
 * causal dependency resolution, idempotency headers, and error classification.
 */
export class SyncEngine {
  private repository: IOutboxRepository;
  private config: SyncEngineConfig;
  private sender: HttpSenderFunction;
  private isOnline: boolean = true;
  private isProcessing: boolean = false;
  private listeners: Set<SyncStateListener> = new Set();
  private timerId: ReturnType<typeof setTimeout> | null = null;

  constructor(
    repository: IOutboxRepository,
    sender: HttpSenderFunction,
    config?: Partial<SyncEngineConfig>
  ) {
    this.repository = repository;
    this.sender = sender;
    this.config = {
      baseBackoffMs: config?.baseBackoffMs ?? 1000,
      maxBackoffMs: config?.maxBackoffMs ?? 300000, // 5 minutes
      maxAttempts: config?.maxAttempts ?? 5,
      apiBaseUrl: config?.apiBaseUrl ?? 'http://10.0.2.2:3000/api',
    };
  }

  /**
   * Initialize Sync Engine and resume pending outbox items after hard kill / launch
   */
  async init(): Promise<void> {
    await this.repository.init();
    await this.resume();
  }

  /**
   * Queue a new item into the outbox
   */
  async queue(
    type: OutboxItem['type'],
    payload: OutboxPayload,
    idempotencyKey: string,
    parentId?: string | null
  ): Promise<OutboxItem> {
    const item: OutboxItem = {
      id: `outbox_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      type,
      payload,
      idempotency_key: idempotencyKey,
      parent_id: parentId ?? null,
      status: 'queued',
      attempts: 0,
      max_attempts: this.config.maxAttempts,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    await this.repository.save(item);
    this.notifyListeners();

    // Trigger sync attempt immediately if online
    if (this.isOnline) {
      this.triggerSync();
    }

    return item;
  }

  /**
   * Set network availability status (e.g. from NetInfo listener)
   */
  setOnlineStatus(online: boolean): void {
    const wasOffline = !this.isOnline;
    this.isOnline = online;

    if (wasOffline && online) {
      // Network regained: resume sync immediately
      this.triggerSync();
    }
  }

  getOnlineStatus(): boolean {
    return this.isOnline;
  }

  /**
   * Resume pending outbox items on app cold start or connectivity regain
   */
  async resume(): Promise<void> {
    const items = await this.repository.getAll();
    
    // Reset any items that were stuck in 'syncing' during a hard kill
    for (const item of items) {
      if (item.status === 'syncing') {
        item.status = 'queued';
        item.updated_at = new Date().toISOString();
        await this.repository.update(item);
      }
    }

    this.notifyListeners();

    if (this.isOnline) {
      this.triggerSync();
    }
  }

  /**
   * Trigger queue processing
   */
  triggerSync(): void {
    if (this.isProcessing || !this.isOnline) {
      return;
    }
    this.processQueue();
  }

  /**
   * Main Queue Processor Loop
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing || !this.isOnline) {
      return;
    }

    this.isProcessing = true;

    try {
      const allItems = await this.repository.getAll();
      const now = Date.now();

      // Filter executable items: queued status and retry backoff timer expired
      const pending = allItems.filter((item) => {
        if (item.status !== 'queued') return false;
        if (item.next_retry_at && item.next_retry_at > now) return false;
        return true;
      });

      for (const item of pending) {
        if (!this.isOnline) break;

        // Check Causal Dependency: E.g. Punch-out requires Punch-in synced; Photo requires Incident synced
        const canSync = await this.satisfiesCausalDependencies(item, allItems);
        if (!canSync) {
          continue; // Skip this item until parent item is synced
        }

        await this.syncItem(item);
      }
    } finally {
      this.isProcessing = false;
      this.notifyListeners();
      this.scheduleNextRetry();
    }
  }

  /**
   * Verify if Causal Dependencies are met for an Outbox Item
   */
  private async satisfiesCausalDependencies(
    item: OutboxItem,
    allItems: OutboxItem[]
  ): Promise<boolean> {
    // Rule 1: Photo upload requires parent Incident text report to be 'synced'
    if (item.type === 'INCIDENT_PHOTO' && item.parent_id) {
      const parentIncident = allItems.find((i) => i.id === item.parent_id);
      if (!parentIncident || parentIncident.status !== 'synced') {
        return false;
      }
    }

    // Rule 2: Punch-Out requires corresponding Punch-In for the shift to be 'synced'
    if (item.type === 'PUNCH_OUT') {
      const punchOutPayload = item.payload as PunchPayload;
      const matchingPunchIn = allItems.find(
        (i) =>
          i.type === 'PUNCH_IN' &&
          (i.payload as PunchPayload).shift_id === punchOutPayload.shift_id
      );

      if (matchingPunchIn && matchingPunchIn.status !== 'synced') {
        return false;
      }
    }

    return true;
  }

  /**
   * Sync an Individual Outbox Item via HTTP with Error Classification
   */
  private async syncItem(item: OutboxItem): Promise<void> {
    item.status = 'syncing';
    item.attempts += 1;
    item.updated_at = new Date().toISOString();
    await this.repository.update(item);
    this.notifyListeners();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Idempotency-Key': item.idempotency_key,
    };

    try {
      const endpoint = this.getEndpoint(item);
      const response = await this.sender(
        `${this.config.apiBaseUrl}${endpoint.path}`,
        endpoint.method,
        headers,
        item.payload
      );

      if (response.status >= 200 && response.status < 300) {
        // Successful Sync
        item.status = 'synced';
        item.last_error = null;
        item.error_type = null;
        item.next_retry_at = null;
        await this.repository.update(item);
      } else if (response.status >= 400 && response.status < 500 && response.status !== 401) {
        // Terminal Error (e.g. 400 Bad Request, 422 Unprocessable Entity)
        item.status = 'rejected';
        item.error_type = 'TERMINAL';
        item.last_error = `Terminal HTTP ${response.status}: ${JSON.stringify(response.data)}`;
        item.next_retry_at = null;
        await this.repository.update(item);
      } else {
        // Retryable Error (5xx Server Error, 401 Refresh needed, etc.)
        this.handleRetryableError(item, `HTTP ${response.status}: Server Error`);
      }
    } catch (err: unknown) {
      // Network Exception, Timeout, DNS failure -> Retryable Error
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.handleRetryableError(item, `Network Exception: ${errorMsg}`);
    }

    this.notifyListeners();
  }

  /**
   * Handle Retryable Errors with Exponential Backoff & Jitter
   */
  private handleRetryableError(item: OutboxItem, errorMessage: string): void {
    item.last_error = errorMessage;
    item.error_type = 'RETRYABLE';

    if (item.attempts >= item.max_attempts) {
      // Exceeded max attempts: move to Dead-Letter State
      item.status = 'dead_letter';
      item.next_retry_at = null;
    } else {
      // Calculate Exponential Backoff with Jitter
      // Backoff = min(maxBackoff, baseBackoff * 2^(attempts-1) + jitter)
      const baseDelay = this.config.baseBackoffMs * Math.pow(2, item.attempts - 1);
      const jitter = Math.floor(Math.random() * 500); // Jitter 0-500ms
      const backoffMs = Math.min(this.config.maxBackoffMs, baseDelay + jitter);

      item.status = 'queued';
      item.next_retry_at = Date.now() + backoffMs;
    }

    this.repository.update(item);
  }

  /**
   * Determine API Endpoint based on Outbox Item type
   */
  private getEndpoint(item: OutboxItem): { path: string; method: string } {
    switch (item.type) {
      case 'PUNCH_IN':
      case 'PUNCH_OUT':
        return { path: '/attendance/punch', method: 'POST' };
      case 'INCIDENT':
        return { path: '/incidents', method: 'POST' };
      case 'INCIDENT_PHOTO': {
        const photoPayload = item.payload as IncidentPhotoPayload;
        return { path: `/incidents/${photoPayload.incident_id}/photo`, method: 'POST' };
      }
      case 'PATROL_CHECKPOINT':
        return { path: '/checkpoints/scan', method: 'POST' };
      default:
        return { path: '/sync', method: 'POST' };
    }
  }

  /**
   * Schedule timer for next retrying item if needed
   */
  private scheduleNextRetry(): void {
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }

    this.repository.getAll().then((items) => {
      const retryingItems = items
        .filter((i) => i.status === 'queued' && i.next_retry_at && i.next_retry_at > Date.now())
        .sort((a, b) => (a.next_retry_at || 0) - (b.next_retry_at || 0));

      if (retryingItems.length > 0 && retryingItems[0].next_retry_at) {
        const timeUntilNext = Math.max(50, retryingItems[0].next_retry_at - Date.now());
        this.timerId = setTimeout(() => {
          this.triggerSync();
        }, timeUntilNext);
      }
    });
  }

  /**
   * Reactive Subscriber System
   */
  subscribe(listener: SyncStateListener): () => void {
    this.listeners.add(listener);
    // Immediately publish current state
    this.repository.getAll().then((items) => listener(items));

    return () => {
      this.listeners.delete(listener);
    };
  }

  private async notifyListeners(): Promise<void> {
    const items = await this.repository.getAll();
    this.listeners.forEach((listener) => listener(items));
  }

  /**
   * Debug & Observation Helpers
   */
  async getOutboxState(): Promise<OutboxItem[]> {
    return this.repository.getAll();
  }

  async clearOutbox(): Promise<void> {
    await this.repository.clearAll();
    this.notifyListeners();
  }
}
