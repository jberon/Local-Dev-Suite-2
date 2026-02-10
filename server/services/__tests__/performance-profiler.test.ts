import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (factory: () => any) => factory(),
}));

import { performanceProfilerService } from "../performance-profiler.service";

describe("PerformanceProfilerService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    performanceProfilerService.clearMetrics();
  });

  afterEach(() => {
    for (const op of performanceProfilerService.getActiveOperations()) {
      performanceProfilerService.endOperation(op.id);
    }
  });

  it("should return a valid instance", () => {
    expect(performanceProfilerService).toBeDefined();
  });

  it("should start and end an operation", () => {
    const id = performanceProfilerService.startOperation("test-op", "api_request");
    expect(id).toBeTruthy();
    expect(id).toContain("api_request");

    const metric = performanceProfilerService.endOperation(id, true);
    expect(metric).not.toBeNull();
    expect(metric!.name).toBe("test-op");
    expect(metric!.category).toBe("api_request");
    expect(metric!.success).toBe(true);
    expect(metric!.duration).toBeGreaterThanOrEqual(0);
  });

  it("should return null when ending unknown operation", () => {
    const result = performanceProfilerService.endOperation("nonexistent-id");
    expect(result).toBeNull();
  });

  it("should track metadata on operations", () => {
    const meta = { model: "gpt-4", tokens: 100 };
    const id = performanceProfilerService.startOperation("llm-call", "llm_generation", meta);
    const metric = performanceProfilerService.endOperation(id, true);

    expect(metric!.metadata).toEqual(meta);
  });

  it("should record error message on failed operation", () => {
    const id = performanceProfilerService.startOperation("fail-op", "database_query");
    const metric = performanceProfilerService.endOperation(id, false, "Connection refused");

    expect(metric!.success).toBe(false);
    expect(metric!.error).toBe("Connection refused");
  });

  it("should track async operation with trackOperation", async () => {
    const result = await performanceProfilerService.trackOperation(
      "async-op",
      "api_request",
      async () => {
        return "result-value";
      }
    );

    expect(result).toBe("result-value");
  });

  it("should propagate error from trackOperation", async () => {
    await expect(
      performanceProfilerService.trackOperation(
        "failing-op",
        "api_request",
        async () => {
          throw new Error("async failure");
        }
      )
    ).rejects.toThrow("async failure");
  });

  it("should track sync operation with trackSync", () => {
    const result = performanceProfilerService.trackSync(
      "sync-op",
      "validation",
      () => 42
    );

    expect(result).toBe(42);
  });

  it("should propagate error from trackSync", () => {
    expect(() =>
      performanceProfilerService.trackSync("sync-fail", "parsing", () => {
        throw new Error("sync failure");
      })
    ).toThrow("sync failure");
  });

  it("should return empty stats when no metrics", () => {
    const stats = performanceProfilerService.getStats();

    expect(stats.totalOperations).toBe(0);
    expect(stats.totalDuration).toBe(0);
    expect(stats.averageDuration).toBe(0);
    expect(stats.successRate).toBe(100);
    expect(stats.byCategory).toEqual([]);
    expect(stats.trends.averageDurationTrend).toBe("stable");
  });

  it("should compute stats after operations", () => {
    const id1 = performanceProfilerService.startOperation("op1", "api_request");
    performanceProfilerService.endOperation(id1, true);

    const id2 = performanceProfilerService.startOperation("op2", "api_request");
    performanceProfilerService.endOperation(id2, false, "Error");

    const stats = performanceProfilerService.getStats();

    expect(stats.totalOperations).toBe(2);
    expect(stats.successRate).toBe(50);
    expect(stats.byCategory.length).toBeGreaterThan(0);
  });

  it("should return category stats", () => {
    const id = performanceProfilerService.startOperation("db-query", "database_query");
    performanceProfilerService.endOperation(id, true);

    const catStats = performanceProfilerService.getCategoryStats("database_query");

    expect(catStats).not.toBeNull();
    expect(catStats!.category).toBe("database_query");
    expect(catStats!.count).toBe(1);
    expect(catStats!.successRate).toBe(100);
  });

  it("should return null for category with no metrics", () => {
    const catStats = performanceProfilerService.getCategoryStats("bundling");
    expect(catStats).toBeNull();
  });

  it("should list active operations", () => {
    const id = performanceProfilerService.startOperation("active-op", "file_operation");
    
    const active = performanceProfilerService.getActiveOperations();
    expect(active.length).toBeGreaterThanOrEqual(1);
    expect(active.some(op => op.id === id)).toBe(true);

    performanceProfilerService.endOperation(id);
  });

  it("should clear metrics", () => {
    const id = performanceProfilerService.startOperation("op", "validation");
    performanceProfilerService.endOperation(id, true);

    performanceProfilerService.clearMetrics();

    const stats = performanceProfilerService.getStats();
    expect(stats.totalOperations).toBe(0);
  });

  it("should export metrics as JSON", () => {
    const id = performanceProfilerService.startOperation("export-op", "parsing");
    performanceProfilerService.endOperation(id, true);

    const json = performanceProfilerService.exportMetrics("json");
    const parsed = JSON.parse(json);
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed.length).toBeGreaterThan(0);
  });

  it("should export metrics as CSV", () => {
    const id = performanceProfilerService.startOperation("csv-op", "parsing");
    performanceProfilerService.endOperation(id, true);

    const csv = performanceProfilerService.exportMetrics("csv");
    expect(csv).toContain("id,name,category");
    expect(csv).toContain("csv-op");
  });

  it("should emit events on operation start and end", () => {
    const startListener = vi.fn();
    const endListener = vi.fn();
    performanceProfilerService.on("operationStarted", startListener);
    performanceProfilerService.on("operationEnded", endListener);

    const id = performanceProfilerService.startOperation("event-op", "api_request");
    expect(startListener).toHaveBeenCalledTimes(1);

    performanceProfilerService.endOperation(id, true);
    expect(endListener).toHaveBeenCalledTimes(1);

    performanceProfilerService.off("operationStarted", startListener);
    performanceProfilerService.off("operationEnded", endListener);
  });

  it("should include percentile data in category stats", () => {
    for (let i = 0; i < 5; i++) {
      const id = performanceProfilerService.startOperation(`p-op-${i}`, "validation");
      performanceProfilerService.endOperation(id, true);
    }

    const catStats = performanceProfilerService.getCategoryStats("validation");
    expect(catStats).not.toBeNull();
    expect(catStats!.p50).toBeDefined();
    expect(catStats!.p95).toBeDefined();
    expect(catStats!.p99).toBeDefined();
  });
});
