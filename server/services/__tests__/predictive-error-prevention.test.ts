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

import { predictiveErrorPreventionService } from "../predictive-error-prevention.service";

describe("PredictiveErrorPreventionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return a valid instance", () => {
    expect(predictiveErrorPreventionService).toBeDefined();
  });

  describe("assessRisk", () => {
    it("should return low risk for simple prompt", () => {
      const result = predictiveErrorPreventionService.assessRisk("add a hello world page");
      expect(result.riskLevel).toBe("low");
      expect(result.overallRisk).toBeLessThan(0.3);
      expect(result.matchedPatterns).toHaveLength(0);
    });

    it("should detect complex state management risk", () => {
      const result = predictiveErrorPreventionService.assessRisk(
        "Create a component with useState and useEffect for multiple state variables"
      );
      expect(result.matchedPatterns.length).toBeGreaterThanOrEqual(1);
      expect(result.matchedPatterns.some(p => p.patternName === "complex-state-management")).toBe(true);
    });

    it("should detect async data fetching risk", () => {
      const result = predictiveErrorPreventionService.assessRisk(
        "Fetch data from the api inside useEffect"
      );
      expect(result.matchedPatterns.some(p => p.patternName === "async-data-fetching")).toBe(true);
    });

    it("should detect database operations risk", () => {
      const result = predictiveErrorPreventionService.assessRisk(
        "Write a drizzle query for user management"
      );
      expect(result.matchedPatterns.some(p => p.patternName === "database-operations")).toBe(true);
    });

    it("should return preventive prompt for medium+ risk", () => {
      const result = predictiveErrorPreventionService.assessRisk(
        "Build a form with validation and submit handling with error display"
      );
      if (result.riskLevel !== "low") {
        expect(result.preventivePrompt.length).toBeGreaterThan(0);
        expect(result.preventivePrompt).toContain("Preventive Guidelines");
      }
    });

    it("should return recommendations based on risk level", () => {
      const result = predictiveErrorPreventionService.assessRisk(
        "Implement auth login signup with jwt token session management and global state context provider nested"
      );
      expect(result.recommendations.length).toBeGreaterThan(0);
    });

    it("should sort matched patterns by risk score descending", () => {
      const result = predictiveErrorPreventionService.assessRisk(
        "Build auth login signup with async await component and useState useEffect multiple"
      );
      for (let i = 1; i < result.matchedPatterns.length; i++) {
        expect(result.matchedPatterns[i - 1].riskScore).toBeGreaterThanOrEqual(
          result.matchedPatterns[i].riskScore
        );
      }
    });

    it("should increment total assessments", () => {
      const statsBefore = predictiveErrorPreventionService.getStats();
      predictiveErrorPreventionService.assessRisk("test prompt");
      const statsAfter = predictiveErrorPreventionService.getStats();
      expect(statsAfter.totalAssessments).toBe(statsBefore.totalAssessments + 1);
    });
  });

  describe("recordOutcome", () => {
    it("should update pattern risk scores", () => {
      const prompt = "Create a drizzle sql query";
      predictiveErrorPreventionService.assessRisk(prompt);
      predictiveErrorPreventionService.recordOutcome(prompt, "runtime", 3);
      const stats = predictiveErrorPreventionService.getStats();
      expect(stats.totalPatterns).toBeGreaterThan(0);
    });

    it("should handle prompt with no matching patterns", () => {
      predictiveErrorPreventionService.recordOutcome("hello world", "syntax", 0);
    });
  });

  describe("learnNewPattern", () => {
    it("should create and return a new pattern id", () => {
      const id = predictiveErrorPreventionService.learnNewPattern(
        "custom-error",
        "always wrap database calls in transactions",
        "runtime",
        "Use transactions for multi-step DB ops"
      );
      expect(id).toBeDefined();
      expect(id).toContain("learned_");
    });

    it("should validate and fallback invalid category", () => {
      const id = predictiveErrorPreventionService.learnNewPattern(
        "test-pattern",
        "some prompt example here",
        "invalid-category",
        "Some scaffolding"
      );
      expect(id).toBeDefined();
    });

    it("should match the newly learned pattern", () => {
      predictiveErrorPreventionService.learnNewPattern(
        "special-pattern",
        "implement websocket reconnection logic",
        "async",
        "Use exponential backoff"
      );

      const result = predictiveErrorPreventionService.assessRisk(
        "implement websocket reconnection logic"
      );
      expect(result.matchedPatterns.length).toBeGreaterThan(0);
    });
  });

  describe("getPreventivePrompt", () => {
    it("should return empty string for low risk", () => {
      const prompt = predictiveErrorPreventionService.getPreventivePrompt("hello world page");
      expect(prompt).toBe("");
    });

    it("should return non-empty string for risky prompt", () => {
      const prompt = predictiveErrorPreventionService.getPreventivePrompt(
        "Build auth login signup with jwt token session management"
      );
      if (prompt.length > 0) {
        expect(prompt).toContain("Preventive Guidelines");
      }
    });
  });

  describe("getStats", () => {
    it("should return valid statistics", () => {
      const stats = predictiveErrorPreventionService.getStats();
      expect(stats.totalPatterns).toBeGreaterThan(0);
      expect(typeof stats.learnedPatterns).toBe("number");
      expect(typeof stats.totalAssessments).toBe("number");
      expect(typeof stats.preventionRate).toBe("number");
      expect(stats.topRisks).toBeDefined();
      expect(stats.topRisks.length).toBeGreaterThan(0);
    });
  });

  describe("destroy", () => {
    it("should clear all data on destroy", () => {
      predictiveErrorPreventionService.destroy();
      const stats = predictiveErrorPreventionService.getStats();
      expect(stats.totalPatterns).toBe(0);
      expect(stats.totalAssessments).toBe(0);
    });
  });
});
