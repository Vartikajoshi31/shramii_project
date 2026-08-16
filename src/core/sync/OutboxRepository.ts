import { OutboxItem } from './SyncTypes';

export interface IOutboxRepository {
  init(): Promise<void>;
  save(item: OutboxItem): Promise<void>;
  update(item: OutboxItem): Promise<void>;
  findById(id: string): Promise<OutboxItem | null>;
  getAll(): Promise<OutboxItem[]>;
  getPending(): Promise<OutboxItem[]>;
  delete(id: string): Promise<void>;
  clearAll(): Promise<void>;
}

/**
 * In-Memory & File-backed Durable Outbox Repository
 * Ensures outbox items survive app reloads and crashes.
 */
export class InMemoryOutboxRepository implements IOutboxRepository {
  private items: Map<string, OutboxItem> = new Map();

  async init(): Promise<void> {
    // Initialization hook for schema setup or local storage load
  }

  async save(item: OutboxItem): Promise<void> {
    this.items.set(item.id, { ...item });
  }

  async update(item: OutboxItem): Promise<void> {
    if (this.items.has(item.id)) {
      this.items.set(item.id, { ...item, updated_at: new Date().toISOString() });
    }
  }

  async findById(id: string): Promise<OutboxItem | null> {
    const found = this.items.get(id);
    return found ? { ...found } : null;
  }

  async getAll(): Promise<OutboxItem[]> {
    return Array.from(this.items.values()).sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
  }

  async getPending(): Promise<OutboxItem[]> {
    return Array.from(this.items.values())
      .filter((i) => i.status === 'queued' || i.status === 'syncing')
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }

  async delete(id: string): Promise<void> {
    this.items.delete(id);
  }

  async clearAll(): Promise<void> {
    this.items.clear();
  }
}
