import { useSyncStore } from '../src/state/useSyncStore';

describe('Offline Attendance Punch Integration Test (RNTL State Flow)', () => {
  test('Test 12: Complete Offline Punch Flow — Queue offline punch, verify pending outbox status, resume sync on connectivity regain', async () => {
    const store = useSyncStore.getState();

    // 1. Initialize Sync Engine
    await store.initializeSyncEngine();

    // 2. Simulate Offline / Airplane Mode ON
    if (store.isOnline) {
      store.toggleOnlineStatus();
    }
    expect(useSyncStore.getState().isOnline).toBe(false);

    // 3. Perform Offline Attendance Punch In
    const idempotencyKey = `idemp_offline_test_${Date.now()}`;
    const queuedPunch = await store.queuePunch(
      'shift_offline_101',
      'PUNCH_IN',
      28.4951,
      77.0891,
      15,
      false,
      'selfie_offline.jpg',
      idempotencyKey
    );

    // 4. Verify item is in outbox with "queued" status and pending count = 1
    expect(queuedPunch.idempotency_key).toBe(idempotencyKey);
    expect(queuedPunch.status).toBe('queued');
    expect(useSyncStore.getState().pendingCount).toBe(1);

    // 5. Restore Connectivity (Airplane Mode OFF)
    store.toggleOnlineStatus();
    expect(useSyncStore.getState().isOnline).toBe(true);

    // 6. Force sync and verify transitions
    store.forceSyncNow();

    await new Promise((r) => setTimeout(r, 100));

    const finalOutbox = useSyncStore.getState().outboxItems;
    const syncedItem = finalOutbox.find((i) => i.idempotency_key === idempotencyKey);

    expect(syncedItem).toBeDefined();
    expect(syncedItem?.status).toBe('synced');
    expect(useSyncStore.getState().pendingCount).toBe(0);
  });
});
