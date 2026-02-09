interface IdempotencyRecord {
  key: string;
  jobId: string;
  createdAt: number;
  expiresAt: number;
}

export class IdempotencyService {
  private records = new Map<string, IdempotencyRecord>();
  private readonly ttlMs = 300000;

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
