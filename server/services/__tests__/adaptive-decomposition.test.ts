import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: () => any) => fn(),
}));

import { adaptiveDecompositionService } from "../adaptive-decomposition.service";

describe("AdaptiveDecompositionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return a valid instance", () => {
    expect(adaptiveDecompositionService).toBeDefined();
  });

  describe("getOptimalStrategy", () => {
    it("should return coarse strategy for low complexity", () => {
      const strategy = adaptiveDecompositionService.getOptimalStrategy("gpt-4", "generate", 3);
      expect(strategy.stepCount).toBe(1);
      expect(strategy.stepGranularity).toBe("coarse");
      expect(strategy.mergeThreshold).toBe(2000);
      expect(strategy.splitThreshold).toBe(8000);
      expect(strategy.parallelizable).toBe(false);
    });

    it("should return medium strategy for medium complexity", () => {
      const strategy = adaptiveDecompositionService.getOptimalStrategy("gpt-4", "generate", 8);
      expect(strategy.stepCount).toBe(3);
      expect(strategy.stepGranularity).toBe("medium");
      expect(strategy.mergeThreshold).toBe(1500);
      expect(strategy.splitThreshold).toBe(6000);
      expect(strategy.parallelizable).toBe(true);
    });

    it("should return fine strategy for high complexity", () => {
      const strategy = adaptiveDecompositionService.getOptimalStrategy("gpt-4", "generate", 15);
      expect(strategy.stepCount).toBe(5);
      expect(strategy.stepGranularity).toBe("fine");
      expect(strategy.mergeThreshold).toBe(1000);
      expect(strategy.splitThreshold).toBe(4000);
      expect(strategy.parallelizable).toBe(true);
    });

    it("should adjust for small models (3b)", () => {
      const strategy = adaptiveDecompositionService.getOptimalStrategy("llama-3b", "generate", 3);
      expect(strategy.stepCount).toBe(2);
      expect(strategy.splitThreshold).toBe(Math.round(8000 * 0.7));
    });

    it("should adjust for small models (7b)", () => {
      const strategy = adaptiveDecompositionService.getOptimalStrategy("model-7b", "generate", 8);
      expect(strategy.stepCount).toBe(4);
      expect(strategy.splitThreshold).toBe(Math.round(6000 * 0.7));
    });

    it("should include model and taskType in strategy id", () => {
      const strategy = adaptiveDecompositionService.getOptimalStrategy("gpt-4", "refactor", 5);
      expect(strategy.id).toContain("gpt-4");
      expect(strategy.id).toContain("refactor");
      expect(strategy.id).toContain("default");
    });
  });

  describe("recordOutcome", () => {
    it("should record an outcome successfully", () => {
      adaptiveDecompositionService.recordOutcome({
        strategyId: "test-strategy",
        model: "gpt-4",
        taskType: "generate",
        promptComplexity: 10,
        stepCount: 3,
        qualityScore: 80,
        completionRate: 0.9,
        totalDurationMs: 5000,
        tokensUsed: 1000,
        errorsEncountered: 0,
      });

      const profile = adaptiveDecompositionService.getModelProfile("gpt-4", "generate");
      expect(profile).not.toBeNull();
      expect(profile!.model).toBe("gpt-4");
      expect(profile!.taskType).toBe("generate");
    });

    it("should recalculate profile after recording outcome", () => {
      for (let i = 0; i < 5; i++) {
        adaptiveDecompositionService.recordOutcome({
          strategyId: "test-strategy",
          model: "test-model",
          taskType: "debug",
          promptComplexity: 10,
          stepCount: 4,
          qualityScore: 75,
          completionRate: 0.8,
          totalDurationMs: 3000,
          tokensUsed: 800,
          errorsEncountered: 0,
        });
      }

      const profile = adaptiveDecompositionService.getModelProfile("test-model", "debug");
      expect(profile).not.toBeNull();
      expect(profile!.sampleCount).toBe(5);
      expect(profile!.confidenceLevel).toBeGreaterThan(0);
    });
  });

  describe("getModelProfile", () => {
    it("should return null for unknown model/taskType", () => {
      const profile = adaptiveDecompositionService.getModelProfile("unknown-model", "unknown-task");
      expect(profile).toBeNull();
    });
  });

  describe("getAllProfiles", () => {
    it("should return sorted profiles", () => {
      adaptiveDecompositionService.recordOutcome({
        strategyId: "s1",
        model: "model-a",
        taskType: "generate",
        promptComplexity: 5,
        stepCount: 2,
        qualityScore: 90,
        completionRate: 0.95,
        totalDurationMs: 2000,
        tokensUsed: 500,
        errorsEncountered: 0,
      });

      adaptiveDecompositionService.recordOutcome({
        strategyId: "s2",
        model: "model-b",
        taskType: "refactor",
        promptComplexity: 5,
        stepCount: 2,
        qualityScore: 40,
        completionRate: 0.5,
        totalDurationMs: 2000,
        tokensUsed: 500,
        errorsEncountered: 2,
      });

      const profiles = adaptiveDecompositionService.getAllProfiles();
      expect(profiles.length).toBeGreaterThanOrEqual(2);
      if (profiles.length >= 2) {
        expect(profiles[0].avgQualityScore).toBeGreaterThanOrEqual(profiles[1].avgQualityScore);
      }
    });
  });

  describe("getRecommendation", () => {
    it("should return no-data message for unknown model", () => {
      const rec = adaptiveDecompositionService.getRecommendation("totally-new-model");
      expect(rec.recommendations).toHaveLength(1);
      expect(rec.recommendations[0]).toContain("No data available");
      expect(rec.weakTaskTypes).toHaveLength(0);
      expect(rec.strongTaskTypes).toHaveLength(0);
    });

    it("should identify strong task types", () => {
      for (let i = 0; i < 5; i++) {
        adaptiveDecompositionService.recordOutcome({
          strategyId: "s1",
          model: "rec-model",
          taskType: "generate",
          promptComplexity: 5,
          stepCount: 2,
          qualityScore: 85,
          completionRate: 0.9,
          totalDurationMs: 2000,
          tokensUsed: 500,
          errorsEncountered: 0,
        });
      }

      const rec = adaptiveDecompositionService.getRecommendation("rec-model");
      expect(rec.strongTaskTypes).toContain("generate");
    });
  });

  describe("getDecompositionThresholds", () => {
    it("should return defaults with insufficient data", () => {
      const thresholds = adaptiveDecompositionService.getDecompositionThresholds();
      expect(thresholds.decompositionThreshold).toBeDefined();
      expect(thresholds.contextWindowSize).toBeDefined();
      expect(thresholds.maxSteps).toBeDefined();
    });
  });

  describe("getOptimalStrategy with learned profile", () => {
    it("should use learned profile when confidence is high enough", () => {
      for (let i = 0; i < 10; i++) {
        adaptiveDecompositionService.recordOutcome({
          strategyId: "s1",
          model: "learned-model",
          taskType: "plan",
          promptComplexity: 10,
          stepCount: 4,
          qualityScore: 80,
          completionRate: 0.85,
          totalDurationMs: 3000,
          tokensUsed: 1200,
          errorsEncountered: 0,
        });
      }

      const strategy = adaptiveDecompositionService.getOptimalStrategy("learned-model", "plan", 10);
      expect(strategy.id).toContain("learned");
    });
  });

  describe("destroy", () => {
    it("should clear data on destroy", () => {
      adaptiveDecompositionService.destroy();
      const profiles = adaptiveDecompositionService.getAllProfiles();
      expect(profiles).toHaveLength(0);
    });
  });
});
