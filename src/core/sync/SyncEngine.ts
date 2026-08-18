import { IOutboxRepository } from './OutboxRepository';
import { 
  OutboxItem, 
  OutboxPayload, 
  SyncEngineConfig, 
  SyncStateListener, 
  PunchPayload, 
  IncidentPhotoPayload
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
  public repository: IOutboxRepository;
  public config: SyncEngineConfig;
  public sender: HttpSenderFunction;
  public isOnline: boolean;
  public isProcessing: boolean;
  private needsAnotherPass: boolean;
  public listeners: Set<SyncStateListener>;
  public timerId: ReturnType<typeof setTimeout> | null;

  constructor(
    repository: IOutboxRepository,
    sender: HttpSenderFunction,
    config?: Partial<SyncEngineConfig>
  ) {
    this.repository = repository;
    this.sender = sender;
    this.isOnline = true;
    this.isProcessing = false;
    this.needsAnotherPass = false;
    this.listeners = new Set();
    this.timerId = null;
    this.config = {
      baseBackoffMs: config?.baseBackoffMs ?? 1000,
      maxBackoffMs: config?.maxBackoffMs ?? 300000, // 5 minutes
      maxAttempts: config?.maxAttempts ?? 5,
      apiBaseUrl: config?.apiBaseUrl ?? 'http://10.0.2.2:3000/api',
    };
  }

  async init(): Promise<void> {
    if (this.repository && typeof this.repository.init === 'function') {
      await this.repository.init();
    }
    await this.resume();
  }

  destroy(): void {
    this.isOnline = false;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.listeners.clear();
  }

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

    if (this.isOnline) {
      await this.processQueue();
    }

    return item;
  }

  setOnlineStatus(online: boolean): void {
    const wasOffline = !this.isOnline;
    this.isOnline = online;

    if (wasOffline && online) {
      this.triggerSync();
    }
  }

  getOnlineStatus(): boolean {
    return this.isOnline;
  }

  async resume(): Promise<void> {
    if (!this.repository) return;
    const items = await this.repository.getAll();
    
    for (const item of items) {
      if (item.status === 'syncing') {
        item.status = 'queued';
        item.updated_at = new Date().toISOString();
        await this.repository.update(item);
      }
    }

    this.notifyListeners();

    if (this.isOnline) {
      await this.processQueue();
    }
  }

  triggerSync(): void {
    if (!this.isOnline) return;
    this.processQueue();
  }

  public async processQueue(): Promise<void> {
    if (!this.isOnline || !this.repository) {
      return;
    }

    if (this.isProcessing) {
      this.needsAnotherPass = true;
      return;
    }

    this.isProcessing = true;

    try {
      let runAgain = true;
      while (runAgain && this.isOnline) {
        this.needsAnotherPass = false;
        const pending = await this.getPendingItems();

        for (const item of pending) {
          if (!this.isOnline) break;

          const allItems = await this.repository.getAll();
          const canSync = await this.satisfiesCausalDependencies(item, allItems);
          if (!canSync) continue;

          await this.syncItem(item);
        }

        runAgain = this.needsAnotherPass;
      }
    } finally {
      this.isProcessing = false;
      this.notifyListeners();
    }
  }

  private async getPendingItems(): Promise<OutboxItem[]> {
    const allItems = await this.repository.getAll();
    const now = Date.now();
    return allItems.filter((item) => {
      if (item.status !== 'queued') return false;
      if (item.next_retry_at && item.next_retry_at > now) return false;
      return true;
    });
  }

  private async satisfiesCausalDependencies(
    item: OutboxItem,
    allItems: OutboxItem[]
  ): Promise<boolean> {
    if (item.type === 'INCIDENT_PHOTO' && item.parent_id) {
      const parentIncident = allItems.find((i) => i.id === item.parent_id);
      if (!parentIncident || parentIncident.status !== 'synced') {
        return false;
      }
    }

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

  private async syncItem(item: OutboxItem): Promise<void> {
    if (!this.isOnline) return;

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

      if (!this.isOnline) return;

      if (response && response.status >= 200 && response.status < 300) {
        item.status = 'synced';
        item.last_error = null;
        item.error_type = null;
        item.next_retry_at = null;
        await this.repository.update(item);
      } else if (response && response.status >= 400 && response.status < 500 && response.status !== 401) {
        item.status = 'rejected';
        item.error_type = 'TERMINAL';
        item.last_error = `Terminal HTTP ${response.status}: ${JSON.stringify(response.data)}`;
        item.next_retry_at = null;
        await this.repository.update(item);
      } else {
        this.handleRetryableError(item, `HTTP ${response?.status || 500}: Server Error`);
      }
    } catch (err: unknown) {
      if (!this.isOnline) return;
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.handleRetryableError(item, `Network Exception: ${errorMsg}`);
    }

    this.notifyListeners();
  }

  private handleRetryableError(item: OutboxItem, errorMessage: string): void {
    item.last_error = errorMessage;
    item.error_type = 'RETRYABLE';

    if (item.attempts >= item.max_attempts) {
      item.status = 'dead_letter';
      item.next_retry_at = null;
    } else {
      const baseDelay = this.config.baseBackoffMs * Math.pow(2, item.attempts - 1);
      const jitter = Math.floor(Math.random() * 500);
      const backoffMs = Math.min(this.config.maxBackoffMs, baseDelay + jitter);

      item.status = 'queued';
      item.next_retry_at = Date.now() + backoffMs;
    }

    this.repository.update(item);
  }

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

  subscribe(listener: SyncStateListener): () => void {
    this.listeners.add(listener);
    if (this.repository) {
      this.repository.getAll().then((items) => listener(items));
    }

    return () => {
      this.listeners.delete(listener);
    };
  }

  private async notifyListeners(): Promise<void> {
    if (!this.repository) return;
    const items = await this.repository.getAll();
    this.listeners.forEach((listener) => listener(items));
  }

  async getOutboxState(): Promise<OutboxItem[]> {
    return this.repository ? this.repository.getAll() : [];
  }

  async clearOutbox(): Promise<void> {
    if (this.repository) {
      await this.repository.clearAll();
      this.notifyListeners();
    }
  }
}
