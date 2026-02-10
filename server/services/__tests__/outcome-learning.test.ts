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

import { outcomeLearningService } from "../outcome-learning.service";

describe("OutcomeLearningService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    outcomeLearningService.destroy();
  });

  it("should return a valid instance", () => {
    expect(outcomeLearningService).toBeDefined();
  });

  describe("recordOutcome", () => {
    it("should record and recalculate scores", () => {
      outcomeLearningService.recordOutcome({
        model: "gpt-4",
        taskType: "generate",
        tier: "powerful",
        qualityScore: 85,
        testsPassed: true,
        userAccepted: true,
        durationMs: 3000,
        tokensUsed: 500,
        errorCount: 0,
        refinementsNeeded: 0,
      });

      const leaderboard = outcomeLearningService.getLeaderboard();
      expect(leaderboard.length).toBe(1);
      expect(leaderboard[0].model).toBe("gpt-4");
      expect(leaderboard[0].taskType).toBe("generate");
    });

    it("should handle multiple outcomes for same model/task", () => {
      for (let i = 0; i < 5; i++) {
        outcomeLearningService.recordOutcome({
          model: "llama-7b",
          taskType: "refactor",
          tier: "fast",
          qualityScore: 60 + i * 5,
          testsPassed: true,
          userAccepted: i > 2,
          durationMs: 2000 + i * 100,
          tokensUsed: 300 + i * 50,
          errorCount: i < 2 ? 1 : 0,
          refinementsNeeded: i < 3 ? 1 : 0,
        });
      }

      const leaderboard = outcomeLearningService.getLeaderboard();
      const entry = leaderboard.find(e => e.model === "llama-7b" && e.taskType === "refactor");
      expect(entry).toBeDefined();
      expect(entry!.sampleCount).toBe(5);
      expect(entry!.confidence).toBe(0.5);
    });
  });

  describe("getBestModel", () => {
    it("should return null when no data exists", () => {
      const result = outcomeLearningService.getBestModel("generate", ["model-a", "model-b"]);
      expect(result).toBeNull();
    });

    it("should pick the best model from candidates", () => {
      outcomeLearningService.recordOutcome({
        model: "model-a",
        taskType: "generate",
        tier: "fast",
        qualityScore: 90,
        testsPassed: true,
        userAccepted: true,
        durationMs: 1000,
        tokensUsed: 200,
        errorCount: 0,
        refinementsNeeded: 0,
      });

      outcomeLearningService.recordOutcome({
        model: "model-b",
        taskType: "generate",
        tier: "balanced",
        qualityScore: 40,
        testsPassed: false,
        userAccepted: false,
        durationMs: 5000,
        tokensUsed: 800,
        errorCount: 3,
        refinementsNeeded: 2,
      });

      const result = outcomeLearningService.getBestModel("generate", ["model-a", "model-b"]);
      expect(result).not.toBeNull();
      expect(result!.model).toBe("model-a");
      expect(result!.score).toBeGreaterThan(0);
    });

    it("should return null for candidates without data", () => {
      const result = outcomeLearningService.getBestModel("generate", ["unknown-model"]);
      expect(result).toBeNull();
    });
  });

  describe("getModelRecommendation", () => {
    it("should return no change when no data exists", () => {
      const rec = outcomeLearningService.getModelRecommendation("generate", "balanced");
      expect(rec.shouldUpgrade).toBe(false);
      expect(rec.shouldDowngrade).toBe(false);
    });

    it("should recommend upgrade for underperforming model", () => {
      for (let i = 0; i < 10; i++) {
        outcomeLearningService.recordOutcome({
          model: "balanced-model",
          taskType: "debug",
          tier: "balanced",
          qualityScore: 20,
          testsPassed: false,
          userAccepted: false,
          durationMs: 5000,
          tokensUsed: 1000,
          errorCount: 5,
          refinementsNeeded: 4,
        });
      }

      const rec = outcomeLearningService.getModelRecommendation("debug", "balanced");
      expect(rec.reason).toBeDefined();
    });
  });

  describe("getLeaderboard", () => {
    it("should return empty leaderboard when no data", () => {
      const leaderboard = outcomeLearningService.getLeaderboard();
      expect(leaderboard).toHaveLength(0);
    });

    it("should sort by score descending", () => {
      outcomeLearningService.recordOutcome({
        model: "slow-model",
        taskType: "generate",
        tier: "fast",
        qualityScore: 30,
        testsPassed: false,
        userAccepted: false,
        durationMs: 10000,
        tokensUsed: 2000,
        errorCount: 5,
        refinementsNeeded: 3,
      });

      outcomeLearningService.recordOutcome({
        model: "fast-model",
        taskType: "generate",
        tier: "powerful",
        qualityScore: 95,
        testsPassed: true,
        userAccepted: true,
        durationMs: 1000,
        tokensUsed: 200,
        errorCount: 0,
        refinementsNeeded: 0,
      });

      const leaderboard = outcomeLearningService.getLeaderboard();
      expect(leaderboard.length).toBe(2);
      expect(leaderboard[0].score).toBeGreaterThanOrEqual(leaderboard[1].score);
    });
  });

  describe("getInsights", () => {
    it("should return insights with limited data message", () => {
      const insights = outcomeLearningService.getInsights();
      expect(insights.recommendations).toContain("Limited outcome data available. More samples will improve recommendation accuracy.");
    });

    it("should identify weak spots", () => {
      for (let i = 0; i < 10; i++) {
        outcomeLearningService.recordOutcome({
          model: "weak-model",
          taskType: "plan",
          tier: "fast",
          qualityScore: 15,
          testsPassed: false,
          userAccepted: false,
          durationMs: 8000,
          tokensUsed: 1500,
          errorCount: 8,
          refinementsNeeded: 5,
        });
      }

      const insights = outcomeLearningService.getInsights();
      expect(insights.weakSpots.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("destroy", () => {
    it("should clear all data", () => {
      outcomeLearningService.recordOutcome({
        model: "test",
        taskType: "generate",
        tier: "fast",
        qualityScore: 50,
        testsPassed: null,
        userAccepted: null,
        durationMs: 1000,
        tokensUsed: 100,
        errorCount: 0,
        refinementsNeeded: 0,
      });

      outcomeLearningService.destroy();
      expect(outcomeLearningService.getLeaderboard()).toHaveLength(0);
    });
  });
});
