import { describe, it, expect, vi, beforeEach } from "vitest";
import { errorHandlerService } from "./error-handler.service";
import { errorLearningService } from "./error-learning.service";
import { errorPreventionService } from "./error-prevention.service";
import { predictiveErrorPreventionService } from "./predictive-error-prevention.service";

vi.mock("./error-learning.service", () => ({
  errorLearningService: {
    getStats: vi.fn(() => ({
      totalPatterns: 10,
      learnedPatterns: 3,
      totalErrors: 25,
      topCategories: [],
      modelFixRates: {},
      patternFixRates: [],
      overallFixRate: 0.6,
    })),
  },
}));

vi.mock("./error-prevention.service", () => ({
  errorPreventionService: {
    getPatternStats: vi.fn(() => [
      { id: "null-access", category: "null-reference", occurrences: 5 },
      { id: "type-mismatch", category: "type-error", occurrences: 3 },
    ]),
  },
}));

vi.mock("./predictive-error-prevention.service", () => ({
  predictiveErrorPreventionService: {
    getStats: vi.fn(() => ({
      totalPatterns: 15,
      totalAssessments: 100,
      preventionRate: 0.85,
    })),
  },
}));

describe("ErrorHandlerService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should re-export errorLearningService", () => {
    expect(errorLearningService).toBeDefined();
    expect(typeof errorLearningService.getStats).toBe("function");
  });

  it("should re-export errorPreventionService", () => {
    expect(errorPreventionService).toBeDefined();
    expect(typeof errorPreventionService.getPatternStats).toBe("function");
  });

  it("should re-export predictiveErrorPreventionService", () => {
    expect(predictiveErrorPreventionService).toBeDefined();
    expect(typeof predictiveErrorPreventionService.getStats).toBe("function");
  });

  it("should provide access to learning service via getter", () => {
    const learningService = errorHandlerService.learning;
    expect(learningService).toBe(errorLearningService);
  });

  it("should provide access to prevention service via getter", () => {
    const preventionService = errorHandlerService.prevention;
    expect(preventionService).toBe(errorPreventionService);
  });

  it("should provide access to predictive service via getter", () => {
    const predictiveService = errorHandlerService.predictive;
    expect(predictiveService).toBe(predictiveErrorPreventionService);
  });

  it("should aggregate stats from all sub-services", () => {
    const stats = errorHandlerService.getStats();

    expect(stats).toHaveProperty("errorLearning");
    expect(stats).toHaveProperty("errorPrevention");
    expect(stats).toHaveProperty("predictiveErrorPrevention");
  });

  it("should return errorLearning stats from getStats", () => {
    const stats = errorHandlerService.getStats();

    expect(stats.errorLearning).toBeDefined();
    expect(stats.errorLearning.totalPatterns).toBe(10);
    expect(stats.errorLearning.totalErrors).toBe(25);
  });

  it("should return errorPrevention stats from getStats", () => {
    const stats = errorHandlerService.getStats();

    expect(stats.errorPrevention).toBeDefined();
    expect(stats.errorPrevention.patternStats).toBeDefined();
    expect(Array.isArray(stats.errorPrevention.patternStats)).toBe(true);
    expect(stats.errorPrevention.patternStats).toHaveLength(2);
  });

  it("should return predictiveErrorPrevention stats from getStats", () => {
    const stats = errorHandlerService.getStats();

    expect(stats.predictiveErrorPrevention).toBeDefined();
    expect(stats.predictiveErrorPrevention.totalPatterns).toBe(15);
    expect(stats.predictiveErrorPrevention.totalAssessments).toBe(100);
    expect(stats.predictiveErrorPrevention.preventionRate).toBe(0.85);
  });

  it("should be a singleton", () => {
    const instance1 = errorHandlerService;
    const instance2 = errorHandlerService;

    expect(instance1).toBe(instance2);
  });

  it("should delegate learning service calls correctly", () => {
    errorHandlerService.learning.getStats();

    expect(errorLearningService.getStats).toHaveBeenCalled();
  });

  it("should delegate prevention service calls correctly", () => {
    errorHandlerService.prevention.getPatternStats();

    expect(errorPreventionService.getPatternStats).toHaveBeenCalled();
  });

  it("should delegate predictive service calls correctly", () => {
    errorHandlerService.predictive.getStats();

    expect(predictiveErrorPreventionService.getStats).toHaveBeenCalled();
  });
});
