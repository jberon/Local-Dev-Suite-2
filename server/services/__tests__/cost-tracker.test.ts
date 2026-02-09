import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { CostTracker } from "../agent-queue/cost-tracker";

describe("CostTracker", () => {
  let tracker: CostTracker;

  beforeEach(() => {
    tracker = new CostTracker();
  });

  it("should record a cost entry", () => {
    const entry = tracker.record("job1", "gpt-4o", "openai", 1000);
    expect(entry.jobId).toBe("job1");
    expect(entry.model).toBe("gpt-4o");
    expect(entry.inputTokens + entry.outputTokens).toBe(1000);
  });

  it("should set zero cost for local models", () => {
    const entry = tracker.record("job1", "local-model", "lmstudio", 5000);
    expect(entry.estimatedCostUsd).toBe(0);
  });

  it("should calculate non-zero cost for cloud models", () => {
    const entry = tracker.record("job1", "gpt-4o", "openai", 10000);
    expect(entry.estimatedCostUsd).toBeGreaterThan(0);
  });

  it("should retrieve entry by jobId", () => {
    tracker.record("job1", "gpt-4o", "openai", 1000);
    const found = tracker.getForJob("job1");
    expect(found).toBeDefined();
    expect(found!.jobId).toBe("job1");
  });

  it("should return undefined for unknown job", () => {
    expect(tracker.getForJob("nonexistent")).toBeUndefined();
  });

  it("should calculate total cost", () => {
    tracker.record("job1", "gpt-4o", "openai", 1000);
    tracker.record("job2", "gpt-4o", "openai", 2000);
    expect(tracker.getTotalCost()).toBeGreaterThan(0);
  });

  it("should generate summary", () => {
    tracker.record("job1", "local-model", "lmstudio", 1000);
    tracker.record("job2", "gpt-4o", "openai", 2000);
    const summary = tracker.getSummary();
    expect(summary.totalJobs).toBe(2);
    expect(summary.localJobs).toBe(1);
    expect(summary.cloudJobs).toBe(1);
    expect(Object.keys(summary.costByModel).length).toBe(2);
  });

  it("should cap entries at 500", () => {
    for (let i = 0; i < 510; i++) {
      tracker.record(`job${i}`, "gpt-4o", "openai", 100);
    }
    const summary = tracker.getSummary();
    expect(summary.totalJobs).toBeLessThanOrEqual(500);
  });
});
