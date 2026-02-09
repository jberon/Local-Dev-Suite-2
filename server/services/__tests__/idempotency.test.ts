import { describe, it, expect, beforeEach } from "vitest";
import { IdempotencyService } from "../agent-queue/idempotency";

describe("IdempotencyService", () => {
  let service: IdempotencyService;

  beforeEach(() => {
    service = new IdempotencyService();
  });

  it("should return null for new keys", () => {
    expect(service.check("key1")).toBeNull();
  });

  it("should return jobId for recorded keys", () => {
    service.record("key1", "job-abc");
    expect(service.check("key1")).toBe("job-abc");
  });

  it("should track different keys independently", () => {
    service.record("key1", "job-1");
    expect(service.check("key1")).toBe("job-1");
    expect(service.check("key2")).toBeNull();
  });
});
