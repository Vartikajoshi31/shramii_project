import { create } from 'zustand';
import { SyncEngine, HttpSenderFunction } from '../core/sync/SyncEngine';
import { InMemoryOutboxRepository } from '../core/sync/OutboxRepository';
import { OutboxItem, OutboxPayload } from '../core/sync/SyncTypes';

interface SyncState {
  syncEngine: SyncEngine;
  outboxItems: OutboxItem[];
  pendingCount: number;
  isOnline: boolean;

  // Actions
  initializeSyncEngine: (customSender?: HttpSenderFunction) => Promise<void>;
  toggleOnlineStatus: () => void;
  queuePunch: (
    shiftId: string,
    type: 'PUNCH_IN' | 'PUNCH_OUT',
    lat: number,
    lng: number,
    accuracy: number,
    isMock: boolean,
    selfieUri: string,
    idempotencyKey: string
  ) => Promise<OutboxItem>;
  queueIncident: (
    id: string,
    category: string,
    description: string,
    severity: 'Low' | 'Medium' | 'High' | 'Critical',
    siteId: string,
    idempotencyKey: string,
    photoUris: string[]
  ) => Promise<OutboxItem>;
  queueCheckpointScan: (
    token: string,
    siteId: string,
    idempotencyKey: string
  ) => Promise<OutboxItem>;
  forceSyncNow: () => void;
  clearOutbox: () => Promise<void>;
}

// Mock HTTP sender implementation for SyncEngine
const defaultHttpSender: HttpSenderFunction = async (
  url: string,
  method: string,
  headers: Record<string, string>,
  body: unknown
): Promise<{ status: number; data: unknown }> => {
  // Synchronous response for offline unit tests without real backend running
  return { status: 200, data: { status: 'synced' } };
};

const repository = new InMemoryOutboxRepository();
const syncEngine = new SyncEngine(repository, defaultHttpSender);

export const useSyncStore = create<SyncState>((set, get) => ({
  syncEngine,
  outboxItems: [],
  pendingCount: 0,
  isOnline: true,

  initializeSyncEngine: async (customSender?: HttpSenderFunction) => {
    if (customSender) {
      (syncEngine as any).sender = customSender;
    }
    // Subscribe to engine's reactive state changes
    syncEngine.subscribe((items) => {
      const pending = items.filter((i) => i.status === 'queued' || i.status === 'syncing').length;
      set({ outboxItems: items, pendingCount: pending });
    });

    await syncEngine.init();
  },

  toggleOnlineStatus: () => {
    const newStatus = !get().isOnline;
    syncEngine.setOnlineStatus(newStatus);
    set({ isOnline: newStatus });
  },

  queuePunch: async (
    shiftId,
    type,
    lat,
    lng,
    accuracy,
    isMock,
    selfieUri,
    idempotencyKey
  ) => {
    const payload: OutboxPayload = {
      shift_id: shiftId,
      type,
      timestamp: new Date().toISOString(),
      latitude: lat,
      longitude: lng,
      accuracy,
      is_mock: isMock,
      selfie_uri: selfieUri,
      idempotency_key: idempotencyKey,
    };

    return syncEngine.queue(type, payload, idempotencyKey, null);
  },

  queueIncident: async (
    id,
    category,
    description,
    severity,
    siteId,
    idempotencyKey,
    photoUris
  ) => {
    const incidentPayload: OutboxPayload = {
      id,
      category,
      description,
      severity,
      timestamp: new Date().toISOString(),
      site_id: siteId,
      idempotency_key: idempotencyKey,
    };

    const primaryItem = await syncEngine.queue('INCIDENT', incidentPayload, idempotencyKey, null);

    for (let index = 0; index < photoUris.length; index++) {
      const photoKey = `${idempotencyKey}_photo_${index}`;
      const photoPayload: OutboxPayload = {
        incident_id: id,
        photo_index: index,
        photo_uri: photoUris[index],
        idempotency_key: photoKey,
      };

      await syncEngine.queue('INCIDENT_PHOTO', photoPayload, photoKey, primaryItem.id);
    }

    return primaryItem;
  },

  queueCheckpointScan: async (token, siteId, idempotencyKey) => {
    const payload: OutboxPayload = {
      token,
      site_id: siteId,
      timestamp: new Date().toISOString(),
      idempotency_key: idempotencyKey,
    };

    return syncEngine.queue('PATROL_CHECKPOINT', payload, idempotencyKey, null);
  },

  forceSyncNow: () => {
    syncEngine.triggerSync();
  },

  clearOutbox: async () => {
    await syncEngine.clearOutbox();
  },
}));
