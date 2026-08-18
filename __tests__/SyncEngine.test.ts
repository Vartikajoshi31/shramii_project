import { SyncEngine } from '../src/core/sync/SyncEngine';
import { InMemoryOutboxRepository } from '../src/core/sync/OutboxRepository';
import { PunchPayload } from '../src/core/sync/SyncTypes';

describe('SyncEngine Core Unit Tests (Framework-Independent)', () => {
  let repository: InMemoryOutboxRepository;
  let activeEngine: SyncEngine | null = null;

  beforeEach(async () => {
    if (activeEngine) {
      activeEngine.destroy();
      activeEngine = null;
    }
    repository = new InMemoryOutboxRepository();
    await repository.clearAll();
  });

  test('Test 1: Queues outbox item with unique idempotency key and initial status "queued"', async () => {
    const mockSender = jest.fn().mockResolvedValue({ status: 200, data: {} });
    activeEngine = new SyncEngine(repository, mockSender);
    activeEngine.setOnlineStatus(false);
    await activeEngine.init();

    const payload: PunchPayload = {
      shift_id: 'shift_1',
      type: 'PUNCH_IN',
      timestamp: new Date().toISOString(),
      latitude: 28.495,
      longitude: 77.089,
      accuracy: 15,
      is_mock: false,
      selfie_uri: 'selfie.jpg',
      idempotency_key: 'idemp_key_101',
    };

    const item = await activeEngine.queue('PUNCH_IN', payload, 'idemp_key_101');

    expect(item.idempotency_key).toBe('idemp_key_101');
    expect(item.status).toBe('queued');
    expect(item.attempts).toBe(0);
  });

  test('Test 2: Successful HTTP 200 sync updates item status to "synced"', async () => {
    const mockSender = jest.fn().mockResolvedValue({ status: 200, data: { status: 'synced' } });
    activeEngine = new SyncEngine(repository, mockSender);
    activeEngine.setOnlineStatus(true);
    await activeEngine.init();

    const item = await activeEngine.queue(
      'PUNCH_IN',
      {
        shift_id: 'shift_1',
        type: 'PUNCH_IN',
        timestamp: new Date().toISOString(),
        latitude: 28.495,
        longitude: 77.089,
        accuracy: 10,
        is_mock: false,
        selfie_uri: 'selfie.jpg',
        idempotency_key: 'idemp_200',
      },
      'idemp_200'
    );

    await new Promise((r) => setTimeout(r, 60));

    const updated = await repository.findById(item.id);
    expect(updated?.status).toBe('synced');
    expect(mockSender).toHaveBeenCalledTimes(1);
  });

  test('Test 3: Terminal HTTP 422 error marks status as "rejected" without further retry', async () => {
    const mockSender = jest.fn().mockResolvedValue({
      status: 422,
      data: { error: 'Guard de-assigned from site' },
    });

    activeEngine = new SyncEngine(repository, mockSender);
    activeEngine.setOnlineStatus(true);
    await activeEngine.init();

    const item = await activeEngine.queue(
      'PUNCH_IN',
      {
        shift_id: 'shift_1',
        type: 'PUNCH_IN',
        timestamp: new Date().toISOString(),
        latitude: 28.495,
        longitude: 77.089,
        accuracy: 10,
        is_mock: false,
        selfie_uri: 'selfie.jpg',
        idempotency_key: 'idemp_422',
      },
      'idemp_422'
    );

    await new Promise((r) => setTimeout(r, 60));

    const updated = await repository.findById(item.id);
    expect(updated?.status).toBe('rejected');
    expect(updated?.error_type).toBe('TERMINAL');
    expect(mockSender).toHaveBeenCalledTimes(1);
  });

  test('Test 4: Retryable HTTP 500 error calculates exponential backoff and increments attempt count', async () => {
    const mockSender = jest.fn().mockResolvedValue({ status: 500, data: { error: 'Internal Server Error' } });

    activeEngine = new SyncEngine(repository, mockSender, {
      baseBackoffMs: 10000,
      maxBackoffMs: 300000,
      maxAttempts: 3,
    });
    activeEngine.setOnlineStatus(true);
    await activeEngine.init();

    const item = await activeEngine.queue(
      'PUNCH_IN',
      {
        shift_id: 'shift_1',
        type: 'PUNCH_IN',
        timestamp: new Date().toISOString(),
        latitude: 28.495,
        longitude: 77.089,
        accuracy: 10,
        is_mock: false,
        selfie_uri: 'selfie.jpg',
        idempotency_key: 'idemp_500',
      },
      'idemp_500'
    );

    await new Promise((r) => setTimeout(r, 60));

    const updated = await repository.findById(item.id);
    expect(updated?.attempts).toBe(1);
    expect(updated?.status).toBe('queued');
    expect(updated?.next_retry_at).toBeGreaterThan(Date.now());
  });

  test('Test 5: Exceeding max attempts parks item in "dead_letter" state', async () => {
    const mockSender = jest.fn().mockResolvedValue({ status: 500, data: {} });

    activeEngine = new SyncEngine(repository, mockSender, { maxAttempts: 1, baseBackoffMs: 10000 });
    activeEngine.setOnlineStatus(true);
    await activeEngine.init();

    const item = await activeEngine.queue(
      'PUNCH_IN',
      {
        shift_id: 'shift_1',
        type: 'PUNCH_IN',
        timestamp: new Date().toISOString(),
        latitude: 28.495,
        longitude: 77.089,
        accuracy: 10,
        is_mock: false,
        selfie_uri: 'selfie.jpg',
        idempotency_key: 'idemp_dl',
      },
      'idemp_dl'
    );

    await new Promise((r) => setTimeout(r, 60));

    const updated = await repository.findById(item.id);
    expect(updated?.status).toBe('dead_letter');
    expect(updated?.attempts).toBe(1);
  });

  test('Test 6: Causal Dependency — PUNCH_OUT is blocked until PUNCH_IN for shift is "synced"', async () => {
    const mockSender = jest.fn().mockImplementation((url, method, headers, body) => {
      if (body && body.type === 'PUNCH_IN') {
        return Promise.resolve({ status: 500, data: {} });
      }
      return Promise.resolve({ status: 200, data: {} });
    });

    activeEngine = new SyncEngine(repository, mockSender, { baseBackoffMs: 10000 });
    activeEngine.setOnlineStatus(true);
    await activeEngine.init();

    await activeEngine.queue(
      'PUNCH_IN',
      {
        shift_id: 'shift_cyber_99',
        type: 'PUNCH_IN',
        timestamp: new Date().toISOString(),
        latitude: 28.495,
        longitude: 77.089,
        accuracy: 10,
        is_mock: false,
        selfie_uri: 'in.jpg',
        idempotency_key: 'key_in',
      },
      'key_in'
    );

    const punchOut = await activeEngine.queue(
      'PUNCH_OUT',
      {
        shift_id: 'shift_cyber_99',
        type: 'PUNCH_OUT',
        timestamp: new Date().toISOString(),
        latitude: 28.495,
        longitude: 77.089,
        accuracy: 10,
        is_mock: false,
        selfie_uri: 'out.jpg',
        idempotency_key: 'key_out',
      },
      'key_out'
    );

    await new Promise((r) => setTimeout(r, 60));

    const outState = await repository.findById(punchOut.id);
    expect(outState?.status).toBe('queued');
    expect(outState?.attempts).toBe(0);
  });

  test('Test 7: Causal Dependency — INCIDENT_PHOTO is blocked until parent INCIDENT text report is "synced"', async () => {
    const mockSender = jest.fn().mockResolvedValue({ status: 200, data: {} });

    activeEngine = new SyncEngine(repository, mockSender);
    activeEngine.setOnlineStatus(false);
    await activeEngine.init();

    const incidentId = 'inc_1001';
    const primaryItem = await activeEngine.queue(
      'INCIDENT',
      {
        id: incidentId,
        category: 'Gate Breach',
        description: 'Gate 2 security breach',
        severity: 'High',
        timestamp: new Date().toISOString(),
        site_id: 'site_1',
        idempotency_key: 'inc_key',
      },
      'inc_key'
    );

    const photoItem = await activeEngine.queue(
      'INCIDENT_PHOTO',
      {
        incident_id: incidentId,
        photo_index: 0,
        photo_uri: 'photo.jpg',
        idempotency_key: 'photo_key',
      },
      'photo_key',
      primaryItem.id
    );

    activeEngine.setOnlineStatus(true);
    await activeEngine.processQueue();
    await new Promise((r) => setTimeout(r, 60));

    const updatedPrimary = await repository.findById(primaryItem.id);
    const updatedPhoto = await repository.findById(photoItem.id);

    expect(updatedPrimary?.status).toBe('synced');
    expect(updatedPhoto?.status).toBe('synced');
  });

  test('Test 8: Cold Start / Hard Kill Recovery resets stuck "syncing" items to "queued"', async () => {
    const mockSender = jest.fn().mockResolvedValue({ status: 200, data: {} });

    const stuckItem = {
      id: 'stuck_item_1',
      type: 'PUNCH_IN' as const,
      payload: {
        shift_id: 's1',
        type: 'PUNCH_IN' as const,
        timestamp: new Date().toISOString(),
        latitude: 28.49,
        longitude: 77.08,
        accuracy: 10,
        is_mock: false,
        selfie_uri: 's.jpg',
        idempotency_key: 'stuck_key',
      },
      idempotency_key: 'stuck_key',
      status: 'syncing' as const,
      attempts: 1,
      max_attempts: 5,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    await repository.save(stuckItem);

    activeEngine = new SyncEngine(repository, mockSender);
    activeEngine.setOnlineStatus(false);
    await activeEngine.init();

    const recovered = await repository.findById('stuck_item_1');
    expect(recovered?.status).toBe('queued');
    await repository.clearAll();
  });

  test('Test 9: Reactive state subscriber is notified on queue changes', async () => {
    const mockSender = jest.fn().mockResolvedValue({ status: 200, data: {} });
    activeEngine = new SyncEngine(repository, mockSender);
    activeEngine.setOnlineStatus(false);
    await activeEngine.init();

    const listener = jest.fn();
    activeEngine.subscribe(listener);

    await activeEngine.queue(
      'PATROL_CHECKPOINT',
      {
        token: 'QR_CHK_1',
        site_id: 'site_1',
        timestamp: new Date().toISOString(),
        idempotency_key: 'qr_key',
      },
      'qr_key'
    );

    expect(listener).toHaveBeenCalled();
  });
});
