import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../db", () => ({
  db: {
    insert: vi.fn().mockReturnValue({
      values: vi.fn().mockReturnValue({
        catch: vi.fn(),
      }),
    }),
    delete: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({
        then: vi.fn().mockReturnValue({ catch: vi.fn() }),
        catch: vi.fn(),
      }),
      catch: vi.fn(),
    }),
    select: vi.fn().mockReturnValue({
      from: vi.fn().mockResolvedValue([]),
    }),
  },
}));
vi.mock("../../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("@shared/schema", () => ({
  deadLetterEntries: { jobId: "jobId" },
}));
vi.mock("drizzle-orm", async () => {
  const actual = await vi.importActual("drizzle-orm");
  return {
    ...actual,
    eq: vi.fn((col, val) => ({ col, val })),
    lt: vi.fn((col, val) => ({ col, val })),
  };
});

import { DeadLetterQueue } from "../dead-letter-queue";
import type { AgentJob } from "@shared/agent-types";

function makeJob(overrides: Partial<AgentJob> = {}): AgentJob {
  return {
    id: "job-1",
    projectId: "proj-1",
    projectName: "Test Project",
    prompt: "Build something",
    status: "failed",
    priority: 5,
    queuedAt: Date.now(),
    startedAt: null,
    completedAt: null,
    slotId: null,
    model: null,
    error: "Some error",
    tokensUsed: 0,
    streamChunks: [],
    phase: "Failed",
    estimatedTimeMs: null,
    progress: 0,
    complexityScore: 0,
    preferredModel: null,
    retryCount: 3,
    maxRetries: 3,
    ...overrides,
  };
}

describe("DeadLetterQueue", () => {
  let dlq: DeadLetterQueue;

  beforeEach(() => {
    vi.clearAllMocks();
    dlq = new DeadLetterQueue();
  });

  it("should add a job to the dead letter queue", async () => {
    const job = makeJob();
    await dlq.add(job, "Max retries exceeded");
    const entries = await dlq.getAll();
    expect(entries).toHaveLength(1);
    expect(entries[0].failureReason).toBe("Max retries exceeded");
    expect(entries[0].job.id).toBe("job-1");
  });

  it("should enforce maxEntries limit", async () => {
    for (let i = 0; i < 105; i++) {
      await dlq.add(makeJob({ id: `job-${i}` }), "fail");
    }
    const entries = await dlq.getAll();
    expect(entries.length).toBeLessThanOrEqual(100);
  });

  it("should filter by project with getByProject", async () => {
    await dlq.add(makeJob({ id: "j1", projectId: "p1" }), "fail");
    await dlq.add(makeJob({ id: "j2", projectId: "p2" }), "fail");
    await dlq.add(makeJob({ id: "j3", projectId: "p1" }), "fail");
    const entries = await dlq.getByProject("p1");
    expect(entries).toHaveLength(2);
    expect(entries.every(e => e.job.projectId === "p1")).toBe(true);
  });

  it("should remove a job by id", async () => {
    await dlq.add(makeJob({ id: "j1" }), "fail");
    await dlq.add(makeJob({ id: "j2" }), "fail");
    const removed = await dlq.remove("j1");
    expect(removed).toBe(true);
    const entries = await dlq.getAll();
    expect(entries).toHaveLength(1);
    expect(entries[0].job.id).toBe("j2");
  });

  it("should return false when removing non-existent job", async () => {
    const removed = await dlq.remove("nonexistent");
    expect(removed).toBe(false);
  });

  it("should get a specific entry by job id", async () => {
    await dlq.add(makeJob({ id: "j1" }), "fail reason");
    const entry = await dlq.getEntry("j1");
    expect(entry).toBeDefined();
    expect(entry!.failureReason).toBe("fail reason");
  });

  it("should return undefined for non-existent entry", async () => {
    const entry = await dlq.getEntry("nonexistent");
    expect(entry).toBeUndefined();
  });

  it("should clear all entries and return count", async () => {
    await dlq.add(makeJob({ id: "j1" }), "fail");
    await dlq.add(makeJob({ id: "j2" }), "fail");
    const count = await dlq.clear();
    expect(count).toBe(2);
    const entries = await dlq.getAll();
    expect(entries).toHaveLength(0);
  });

  it("should return size", async () => {
    await dlq.add(makeJob({ id: "j1" }), "fail");
    const s = await dlq.size();
    expect(s).toBe(1);
  });

  it("should expose length property", async () => {
    await dlq.add(makeJob({ id: "j1" }), "fail");
    expect(dlq.length).toBe(1);
  });

  it("destroy should clear entries", async () => {
    await dlq.add(makeJob({ id: "j1" }), "fail");
    dlq.destroy();
    expect(dlq.length).toBe(0);
  });

  it("should cleanup old entries older than maxAgeDays", async () => {
    const now = Date.now();
    const eightDaysAgo = now - (8 * 86400000);
    const fiveDaysAgo = now - (5 * 86400000);

    // Add entries with different timestamps
    await dlq.add(makeJob({ id: "j1" }), "fail");
    await dlq.add(makeJob({ id: "j2" }), "fail");
    await dlq.add(makeJob({ id: "j3" }), "fail");

    // Manually set some entries to be older
    const allEntries = await dlq.getAll();
    allEntries[0].exhaustedAt = eightDaysAgo;
    allEntries[2].exhaustedAt = fiveDaysAgo;

    const removed = await dlq.cleanupOldEntries(7);
    expect(removed).toBe(1); // Only the 8-days-old entry should be removed
    
    const remaining = await dlq.getAll();
    expect(remaining).toHaveLength(2);
    expect(remaining.every(e => e.exhaustedAt >= fiveDaysAgo)).toBe(true);
  });

  it("should not remove entries within maxAgeDays", async () => {
    const now = Date.now();
    const threeDaysAgo = now - (3 * 86400000);

    await dlq.add(makeJob({ id: "j1" }), "fail");
    
    const allEntries = await dlq.getAll();
    allEntries[0].exhaustedAt = threeDaysAgo;

    const removed = await dlq.cleanupOldEntries(7);
    expect(removed).toBe(0);
    
    const remaining = await dlq.getAll();
    expect(remaining).toHaveLength(1);
  });

  it("should return 0 when no entries need cleanup", async () => {
    const removed = await dlq.cleanupOldEntries(7);
    expect(removed).toBe(0);
  });

  it("should accept custom maxAgeDays parameter", async () => {
    const now = Date.now();
    const fiveDaysAgo = now - (5 * 86400000);
    const oneDayAgo = now - (1 * 86400000);

    await dlq.add(makeJob({ id: "j1" }), "fail");
    await dlq.add(makeJob({ id: "j2" }), "fail");

    const allEntries = await dlq.getAll();
    allEntries[0].exhaustedAt = fiveDaysAgo;
    allEntries[1].exhaustedAt = oneDayAgo;

    // Cleanup with 3 days max age
    const removed = await dlq.cleanupOldEntries(3);
    expect(removed).toBe(1); // Only the 5-days-old entry should be removed

    const remaining = await dlq.getAll();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].job.id).toBe("j2");
  });
});
