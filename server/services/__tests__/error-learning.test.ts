import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { errorLearningService } from "../error-learning.service";

describe("ErrorLearningService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    errorLearningService.clearHistory();
  });

  it("should return a valid instance", () => {
    expect(errorLearningService).toBeDefined();
  });

  it("should have initialized common patterns", () => {
    const stats = errorLearningService.getStats();
    expect(stats.totalPatterns).toBeGreaterThan(0);
  });

  it("should record an error occurrence", () => {
    errorLearningService.recordError({
      errorMessage: "Missing semicolon at end of line",
      code: "const x = 1",
      wasFixed: true,
    });

    const stats = errorLearningService.getStats();
    expect(stats.totalErrors).toBe(1);
  });

  it("should match known pattern for syntax error", () => {
    errorLearningService.recordError({
      errorMessage: "Missing semicolon at line 5",
      code: "const x = 1",
      wasFixed: true,
    });

    const stats = errorLearningService.getStats();
    expect(stats.topCategories.some(c => c.category === "syntax")).toBe(true);
  });

  it("should match import error pattern", () => {
    errorLearningService.recordError({
      errorMessage: "Cannot find module 'react'",
      code: "import React from 'react';",
      wasFixed: false,
    });

    const stats = errorLearningService.getStats();
    expect(stats.topCategories.some(c => c.category === "import")).toBe(true);
  });

  it("should match type error pattern", () => {
    errorLearningService.recordError({
      errorMessage: "Type 'string' is not assignable to type 'number'",
      code: "const x: number = 'hello';",
      wasFixed: true,
    });

    const stats = errorLearningService.getStats();
    expect(stats.topCategories.some(c => c.category === "type")).toBe(true);
  });

  it("should match JSX error pattern", () => {
    errorLearningService.recordError({
      errorMessage: "JSX expressions must have one parent element",
      code: "<div/><span/>",
      wasFixed: true,
    });

    const stats = errorLearningService.getStats();
    expect(stats.topCategories.some(c => c.category === "jsx")).toBe(true);
  });

  it("should track model-specific errors", () => {
    errorLearningService.recordError({
      errorMessage: "Missing semicolon",
      code: "const x = 1",
      wasFixed: true,
      modelUsed: "test-model",
    });

    const report = errorLearningService.getModelReport("test-model");
    expect(report.model).toBe("test-model");
    expect(report.totalErrors).toBe(1);
    expect(report.fixedErrors).toBe(1);
  });

  it("should return empty report for unknown model", () => {
    const report = errorLearningService.getModelReport("unknown-model");
    expect(report.totalErrors).toBe(0);
    expect(report.recommendations).toHaveLength(1);
  });

  it("should get auto fix for known pattern", () => {
    const fix = errorLearningService.getAutoFix("Missing semicolon at line 10");
    expect(fix).toBe("Add semicolon at end of line");
  });

  it("should return null for unknown auto fix", () => {
    const fix = errorLearningService.getAutoFix("completely unknown error xyz123");
    expect(fix).toBeNull();
  });

  it("should get prevention prompt with no frequency", () => {
    const prompt = errorLearningService.getPreventionPrompt();
    expect(prompt).toContain("Code Quality Guidelines");
  });

  it("should get prevention prompt with recorded errors", () => {
    errorLearningService.recordError({
      errorMessage: "Missing semicolon at end",
      code: "x",
      wasFixed: true,
    });

    const prompt = errorLearningService.getPreventionPrompt();
    expect(prompt).toContain("Common Error Prevention");
  });

  it("should get prevention prompt with model family context", () => {
    errorLearningService.recordError({
      errorMessage: "Missing semicolon",
      code: "x",
      wasFixed: false,
      modelUsed: "gpt-4",
    });
    errorLearningService.recordError({
      errorMessage: "Missing semicolon again",
      code: "y",
      wasFixed: false,
      modelUsed: "gpt-4",
    });

    const prompt = errorLearningService.getPreventionPrompt("gpt-4");
    expect(prompt).toContain("gpt-4");
  });

  it("should get insights with frequency", () => {
    errorLearningService.recordError({
      errorMessage: "Missing semicolon",
      code: "x",
      wasFixed: true,
    });

    const insights = errorLearningService.getInsights();
    expect(insights.length).toBeGreaterThanOrEqual(1);
    expect(insights[0]).toHaveProperty("category");
    expect(insights[0]).toHaveProperty("commonPatterns");
    expect(insights[0]).toHaveProperty("preventionTips");
  });

  it("should return empty insights when no errors recorded", () => {
    const insights = errorLearningService.getInsights();
    expect(insights).toEqual([]);
  });

  it("should track fix success rates", () => {
    errorLearningService.recordError({
      errorMessage: "Missing semicolon",
      code: "x",
      wasFixed: true,
    });
    errorLearningService.recordError({
      errorMessage: "Missing semicolon",
      code: "y",
      wasFixed: false,
    });

    const stats = errorLearningService.getStats();
    expect(stats.overallFixRate).toBe(0.5);
  });

  it("should track learned pattern count", () => {
    const stats = errorLearningService.getStats();
    expect(stats.learnedPatterns).toBe(0);
  });

  it("should get model report with weaknesses for low fix rate", () => {
    for (let i = 0; i < 5; i++) {
      errorLearningService.recordError({
        errorMessage: "Missing semicolon",
        code: `const x${i}`,
        wasFixed: false,
        modelUsed: "weak-model",
      });
    }

    const report = errorLearningService.getModelReport("weak-model");
    expect(report.fixRate).toBe(0);
    expect(report.weaknesses.length).toBeGreaterThan(0);
  });

  it("should clear history and reset learned patterns", () => {
    errorLearningService.recordError({
      errorMessage: "Missing semicolon",
      code: "x",
      wasFixed: true,
    });

    errorLearningService.clearHistory();

    const stats = errorLearningService.getStats();
    expect(stats.totalErrors).toBe(0);
  });

  it("should destroy cleanly", () => {
    expect(() => errorLearningService.destroy()).not.toThrow();
  });

  it("should handle model report with top patterns", () => {
    for (let i = 0; i < 4; i++) {
      errorLearningService.recordError({
        errorMessage: "Missing semicolon",
        code: `code-${i}`,
        wasFixed: i % 2 === 0,
        modelUsed: "pattern-model",
      });
    }

    const report = errorLearningService.getModelReport("pattern-model");
    expect(report.topPatterns.length).toBeGreaterThan(0);
    expect(report.topPatterns[0]).toHaveProperty("pattern");
    expect(report.topPatterns[0]).toHaveProperty("count");
  });
});
