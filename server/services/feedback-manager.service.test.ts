import { describe, it, expect, beforeEach } from "vitest";
import {
  feedbackManagerService,
  feedbackLearningService,
  feedbackLoopService,
  runtimeFeedbackService,
  type LearnedPattern,
  type LearningStats,
  type RuntimeError,
  type RuntimeLog,
} from "./feedback-manager.service";

describe("FeedbackManagerService", () => {
  beforeEach(() => {
    feedbackManagerService.learning.clearProjectFeedback("test-project");
  });

  it("should be a singleton", () => {
    const instance1 = feedbackManagerService;
    const instance2 = feedbackManagerService;
    expect(instance1).toBe(instance2);
  });

  it("should provide access to feedback learning service via getter", () => {
    expect(feedbackManagerService.learning).toBe(feedbackLearningService);
  });

  it("should provide access to feedback loop service via getter", () => {
    expect(feedbackManagerService.loop).toBe(feedbackLoopService);
  });

  it("should provide access to runtime feedback service via getter", () => {
    expect(feedbackManagerService.runtime).toBe(runtimeFeedbackService);
  });

  it("should re-export feedbackLearningService", () => {
    expect(feedbackLearningService).toBeDefined();
    expect(feedbackLearningService.getStats).toBeDefined();
    expect(feedbackLearningService.recordFeedback).toBeDefined();
  });

  it("should re-export feedbackLoopService", () => {
    expect(feedbackLoopService).toBeDefined();
    expect(feedbackLoopService.processFeedback).toBeDefined();
    expect(feedbackLoopService.getStats).toBeDefined();
  });

  it("should re-export runtimeFeedbackService", () => {
    expect(runtimeFeedbackService).toBeDefined();
    expect(runtimeFeedbackService.reportError).toBeDefined();
    expect(runtimeFeedbackService.reportLog).toBeDefined();
  });

  it("should properly export LearnedPattern type", () => {
    const pattern: LearnedPattern = {
      id: "test-pattern",
      category: "code_style",
      pattern: "test_pattern",
      replacement: "testPattern",
      frequency: 1,
      confidence: 0.5,
      examples: ["example"],
      lastApplied: new Date(),
    };
    expect(pattern).toBeDefined();
  });

  it("should properly export LearningStats type", () => {
    const stats: LearningStats = {
      totalFeedback: 0,
      learnedPatterns: 0,
      applicationRate: 0,
      topCategories: [],
    };
    expect(stats).toBeDefined();
  });

  it("should properly export RuntimeError type", () => {
    const error: RuntimeError = {
      id: "test-error",
      projectId: "test-project",
      type: "syntax_error",
      message: "Test error",
      timestamp: Date.now(),
      source: "browser",
      severity: "error",
      handled: false,
      fixAttempted: false,
    };
    expect(error).toBeDefined();
  });

  it("should properly export RuntimeLog type", () => {
    const log: RuntimeLog = {
      id: "test-log",
      projectId: "test-project",
      level: "info",
      message: "Test log",
      timestamp: Date.now(),
      source: "browser",
    };
    expect(log).toBeDefined();
  });

  it("should allow facade to call learning service methods", () => {
    const projectId = "test-project";
    const entry = feedbackManagerService.learning.recordFeedback(
      projectId,
      "correction",
      "const foo = 1",
      "Use camelCase naming",
      "const fooBar = 1"
    );
    expect(entry).toBeDefined();
    expect(entry.projectId).toBe(projectId);
  });

  it("should allow facade to call loop service methods", async () => {
    const weights = await feedbackManagerService.loop.getAdjustedWeights();
    expect(weights).toBeDefined();
    expect(weights.templateWeights).toBeDefined();
    expect(weights.modelWeights).toBeDefined();
  });

  it("should allow facade to call runtime service methods", () => {
    const projectId = "test-project";
    const session = feedbackManagerService.runtime.startSession(projectId);
    expect(session).toBeDefined();
    expect(session.projectId).toBe(projectId);
    expect(session.status).toBe("active");
  });
});
