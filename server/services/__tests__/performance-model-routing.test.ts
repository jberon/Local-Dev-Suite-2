import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: any) => fn(),
}));

import { performanceModelRouting } from "../performance-model-routing.service";

describe("PerformanceModelRoutingService", () => {
  let service: typeof performanceModelRouting;

  beforeEach(() => {
    vi.clearAllMocks();
    performanceModelRouting.clearAllHistory();
    service = performanceModelRouting;
  });

  describe("recordOutcome", () => {
    it("should store outcome for a model", () => {
      service.recordOutcome({
        model: "model-a",
        role: "builder",
        success: true,
        completionTimeMs: 500,
        tokensUsed: 100,
        timestamp: Date.now(),
      });

      const stats = service.getModelStats("model-a");
      expect(stats).not.toBeNull();
      expect(stats!.totalOutcomes).toBe(1);
      expect(stats!.successCount).toBe(1);
    });

    it("should cap entries at MAX_ENTRIES_PER_MODEL", () => {
      for (let i = 0; i < 110; i++) {
        service.recordOutcome({
          model: "model-b",
          role: "builder",
          success: true,
          completionTimeMs: 100,
          tokensUsed: 50,
          timestamp: Date.now() + i,
        });
      }

      const stats = service.getModelStats("model-b");
      expect(stats!.totalOutcomes).toBeLessThanOrEqual(100);
    });
  });

  describe("recordSuccess", () => {
    it("should record a success outcome", () => {
      service.recordSuccess("model-c", "planner", 300, 200, "ui");

      const stats = service.getModelStats("model-c");
      expect(stats).not.toBeNull();
      expect(stats!.successRate).toBe(1);
    });
  });

  describe("recordFailure", () => {
    it("should record a failure outcome", () => {
      service.recordFailure("model-d", "reviewer", 1000, 500, "timeout", "api");

      const stats = service.getModelStats("model-d");
      expect(stats).not.toBeNull();
      expect(stats!.failureCount).toBe(1);
      expect(stats!.successRate).toBe(0);
    });
  });

  describe("getModelStats", () => {
    it("should return null for unknown model", () => {
      expect(service.getModelStats("nonexistent")).toBeNull();
    });

    it("should compute averages correctly", () => {
      service.recordOutcome({ model: "m1", role: "any", success: true, completionTimeMs: 100, tokensUsed: 50, timestamp: 1000 });
      service.recordOutcome({ model: "m1", role: "any", success: false, completionTimeMs: 300, tokensUsed: 150, timestamp: 2000 });

      const stats = service.getModelStats("m1")!;
      expect(stats.totalOutcomes).toBe(2);
      expect(stats.successCount).toBe(1);
      expect(stats.failureCount).toBe(1);
      expect(stats.successRate).toBe(0.5);
      expect(stats.avgCompletionTimeMs).toBe(200);
      expect(stats.avgTokensUsed).toBe(100);
      expect(stats.lastUsedAt).toBe(2000);
    });

    it("should detect improving trend", () => {
      for (let i = 0; i < 6; i++) {
        service.recordOutcome({
          model: "trend-model",
          role: "any",
          success: i >= 3,
          completionTimeMs: 100,
          tokensUsed: 50,
          timestamp: i,
        });
      }
      const stats = service.getModelStats("trend-model")!;
      expect(stats.recentTrend).toBe("improving");
    });

    it("should detect declining trend", () => {
      for (let i = 0; i < 6; i++) {
        service.recordOutcome({
          model: "decline-model",
          role: "any",
          success: i < 3,
          completionTimeMs: 100,
          tokensUsed: 50,
          timestamp: i,
        });
      }
      const stats = service.getModelStats("decline-model")!;
      expect(stats.recentTrend).toBe("declining");
    });

    it("should detect stable trend for fewer than 6 entries", () => {
      for (let i = 0; i < 4; i++) {
        service.recordOutcome({ model: "stable-model", role: "any", success: true, completionTimeMs: 100, tokensUsed: 50, timestamp: i });
      }
      const stats = service.getModelStats("stable-model")!;
      expect(stats.recentTrend).toBe("stable");
    });
  });

  describe("getAllStats", () => {
    it("should return stats for all tracked models sorted by success rate", () => {
      service.recordOutcome({ model: "a", role: "any", success: true, completionTimeMs: 100, tokensUsed: 50, timestamp: 1 });
      service.recordOutcome({ model: "b", role: "any", success: false, completionTimeMs: 100, tokensUsed: 50, timestamp: 2 });

      const all = service.getAllStats();
      expect(all.length).toBe(2);
      expect(all[0].model).toBe("a");
    });
  });

  describe("getBestModel", () => {
    it("should return null when no models tracked", () => {
      expect(service.getBestModel("any")).toBeNull();
    });

    it("should return null when no model has enough samples", () => {
      service.recordOutcome({ model: "x", role: "any", success: true, completionTimeMs: 100, tokensUsed: 50, timestamp: 1 });
      expect(service.getBestModel("any")).toBeNull();
    });

    it("should return best model when enough samples", () => {
      for (let i = 0; i < 6; i++) {
        service.recordOutcome({ model: "good", role: "builder", success: true, completionTimeMs: 100, tokensUsed: 50, timestamp: i });
        service.recordOutcome({ model: "bad", role: "builder", success: i % 2 === 0, completionTimeMs: 500, tokensUsed: 200, timestamp: i });
      }

      const best = service.getBestModel("builder");
      expect(best).toBe("good");
    });

    it("should consider prompt category for scoring", () => {
      for (let i = 0; i < 6; i++) {
        service.recordOutcome({ model: "ui-model", role: "any", success: true, completionTimeMs: 100, tokensUsed: 50, promptCategory: "ui", timestamp: i });
      }
      const best = service.getBestModel("any", "Build a button component");
      expect(best).toBe("ui-model");
    });
  });

  describe("getTrackedModels", () => {
    it("should list tracked model names", () => {
      service.recordOutcome({ model: "x", role: "any", success: true, completionTimeMs: 100, tokensUsed: 50, timestamp: 1 });
      service.recordOutcome({ model: "y", role: "any", success: true, completionTimeMs: 100, tokensUsed: 50, timestamp: 2 });

      const models = service.getTrackedModels();
      expect(models).toContain("x");
      expect(models).toContain("y");
    });
  });

  describe("clearModelHistory", () => {
    it("should remove a single model's data", () => {
      service.recordOutcome({ model: "del", role: "any", success: true, completionTimeMs: 100, tokensUsed: 50, timestamp: 1 });
      service.clearModelHistory("del");
      expect(service.getModelStats("del")).toBeNull();
    });
  });

  describe("clearAllHistory", () => {
    it("should clear all tracked data", () => {
      service.recordOutcome({ model: "a", role: "any", success: true, completionTimeMs: 100, tokensUsed: 50, timestamp: 1 });
      service.clearAllHistory();
      expect(service.getAllStats()).toHaveLength(0);
    });
  });

  describe("destroy", () => {
    it("should clear all outcomes", () => {
      service.recordOutcome({ model: "a", role: "any", success: true, completionTimeMs: 100, tokensUsed: 50, timestamp: 1 });
      service.destroy();
      expect(service.getAllStats()).toHaveLength(0);
    });
  });

  describe("saveOutcome", () => {
    it("should not throw when db is null", async () => {
      await expect(service.saveOutcome({
        model: "m",
        role: "any",
        success: true,
        completionTimeMs: 100,
        tokensUsed: 50,
        timestamp: Date.now(),
      })).resolves.toBeUndefined();
    });
  });

  describe("loadFromDb", () => {
    it("should not throw when db is null", async () => {
      await expect(service.loadFromDb()).resolves.toBeUndefined();
    });
  });
});
