import { BaseService, ManagedMap } from "../../lib/base-service";

interface IdempotencyRecord {
  key: string;
  jobId: string;
  createdAt: number;
  expiresAt: number;
}

export class IdempotencyService extends BaseService {
  private records = new ManagedMap<string, IdempotencyRecord>({ maxSize: 1000, strategy: "fifo" });
  private readonly ttlMs = 300000;

  constructor() {
    super("IdempotencyService");
  }

  destroy(): void {
    this.records.clear();
  }

  check(key: string): string | null {
    this.cleanup();
    const record = this.records.get(key);
    if (record && record.expiresAt > Date.now()) {
      return record.jobId;
    }
    return null;
  }

  record(key: string, jobId: string): void {
    this.records.set(key, {
      key,
      jobId,
      createdAt: Date.now(),
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, record] of Array.from(this.records.entries())) {
      if (record.expiresAt <= now) {
        this.records.delete(key);
      }
    }
  }
}

export const idempotencyService = new IdempotencyService();
