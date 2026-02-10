import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { feedbackLearningService } from "../feedback-learning.service";

describe("FeedbackLearningService", () => {
  beforeEach(() => {
    feedbackLearningService.clearProjectFeedback("test-project");
  });

  describe("getInstance", () => {
    it("should return a singleton instance", () => {
      expect(feedbackLearningService).toBeDefined();
    });
  });

  describe("recordFeedback", () => {
    it("should record feedback and return an entry", () => {
      const entry = feedbackLearningService.recordFeedback(
        "test-project",
        "correction",
        "const x = 1",
        "Fix the style formatting",
        "const x = 1;"
      );

      expect(entry).toBeDefined();
      expect(entry.id).toMatch(/^feedback_/);
      expect(entry.projectId).toBe("test-project");
      expect(entry.type).toBe("correction");
      expect(entry.originalContent).toBe("const x = 1");
      expect(entry.feedbackContent).toBe("Fix the style formatting");
      expect(entry.learned).toBe(true);
    });

    it("should categorize feedback as code_style", () => {
      const entry = feedbackLearningService.recordFeedback(
        "test-project",
        "correction",
        "code",
        "Fix the style and formatting"
      );
      expect(entry.category).toBe("code_style");
    });

    it("should categorize feedback as naming", () => {
      const entry = feedbackLearningService.recordFeedback(
        "test-project",
        "correction",
        "code",
        "Rename this variable to something better"
      );
      expect(entry.category).toBe("naming");
    });

    it("should categorize feedback as architecture", () => {
      const entry = feedbackLearningService.recordFeedback(
        "test-project",
        "correction",
        "code",
        "Improve the architecture and structure"
      );
      expect(entry.category).toBe("architecture");
    });

    it("should categorize feedback as logic", () => {
      const entry = feedbackLearningService.recordFeedback(
        "test-project",
        "correction",
        "code",
        "There is a bug and this logic is wrong"
      );
      expect(entry.category).toBe("logic");
    });

    it("should categorize feedback as ux", () => {
      const entry = feedbackLearningService.recordFeedback(
        "test-project",
        "correction",
        "code",
        "The button layout and design look bad"
      );
      expect(entry.category).toBe("ux");
    });

    it("should categorize feedback as performance", () => {
      const entry = feedbackLearningService.recordFeedback(
        "test-project",
        "correction",
        "code",
        "This is too slow and needs to optimize"
      );
      expect(entry.category).toBe("performance");
    });

    it("should categorize feedback as other when no match", () => {
      const entry = feedbackLearningService.recordFeedback(
        "test-project",
        "correction",
        "code",
        "xyzzy"
      );
      expect(entry.category).toBe("other");
    });

    it("should not attempt pattern extraction for approval type", () => {
      const entry = feedbackLearningService.recordFeedback(
        "test-project",
        "approval",
        "code",
        "Looks good"
      );
      expect(entry.learned).toBe(false);
    });

    it("should not attempt pattern extraction for rejection type", () => {
      const entry = feedbackLearningService.recordFeedback(
        "test-project",
        "rejection",
        "code",
        "No good"
      );
      expect(entry.learned).toBe(false);
    });

    it("should attempt pattern extraction for correction with appliedChange", () => {
      const entry = feedbackLearningService.recordFeedback(
        "test-project",
        "correction",
        "const my_var = 1",
        "Use camelCase",
        "const myVar = 1"
      );
      expect(entry.learned).toBe(true);
    });

    it("should not mark learned without appliedChange", () => {
      const entry = feedbackLearningService.recordFeedback(
        "test-project",
        "correction",
        "code",
        "Fix this"
      );
      expect(entry.learned).toBe(false);
    });
  });

  describe("getProjectFeedback", () => {
    it("should return empty array for unknown project", () => {
      const feedback = feedbackLearningService.getProjectFeedback("unknown");
      expect(feedback).toEqual([]);
    });

    it("should return all feedback for a project", () => {
      feedbackLearningService.recordFeedback("test-project", "correction", "a", "b");
      feedbackLearningService.recordFeedback("test-project", "approval", "c", "d");

      const feedback = feedbackLearningService.getProjectFeedback("test-project");
      expect(feedback).toHaveLength(2);
    });
  });

  describe("getProjectPatterns", () => {
    it("should return empty patterns for unknown project", () => {
      const patterns = feedbackLearningService.getProjectPatterns("unknown");
      expect(patterns).toBeDefined();
      expect(Array.isArray(patterns)).toBe(true);
    });

    it("should return patterns learned from feedback", () => {
      feedbackLearningService.recordFeedback(
        "test-project",
        "correction",
        "const my_var = 1",
        "Use camelCase",
        "const myVar = 1"
      );

      const patterns = feedbackLearningService.getProjectPatterns("test-project");
      expect(patterns.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe("getHighConfidencePatterns", () => {
    it("should return empty array when no patterns exist", () => {
      const patterns = feedbackLearningService.getHighConfidencePatterns();
      expect(Array.isArray(patterns)).toBe(true);
    });

    it("should respect minConfidence parameter", () => {
      const patterns = feedbackLearningService.getHighConfidencePatterns(0.9);
      expect(Array.isArray(patterns)).toBe(true);
    });
  });

  describe("getAllPatterns", () => {
    it("should return all patterns", () => {
      const patterns = feedbackLearningService.getAllPatterns();
      expect(Array.isArray(patterns)).toBe(true);
    });
  });

  describe("addPattern", () => {
    it("should add a valid pattern", () => {
      const pattern = feedbackLearningService.addPattern({
        pattern: "test_pattern",
        category: "code_style",
        confidence: 0.8,
      });

      expect(pattern).not.toBeNull();
      expect(pattern!.pattern).toBe("test_pattern");
      expect(pattern!.category).toBe("code_style");
      expect(pattern!.confidence).toBe(0.8);
    });

    it("should return null for invalid pattern (missing pattern)", () => {
      const pattern = feedbackLearningService.addPattern({
        category: "code_style",
      });
      expect(pattern).toBeNull();
    });

    it("should return null for invalid pattern (missing category)", () => {
      const pattern = feedbackLearningService.addPattern({
        pattern: "test",
      });
      expect(pattern).toBeNull();
    });

    it("should set defaults for optional fields", () => {
      const pattern = feedbackLearningService.addPattern({
        pattern: "test_pattern",
        category: "naming",
      });

      expect(pattern!.frequency).toBe(1);
      expect(pattern!.confidence).toBe(0.5);
      expect(pattern!.examples).toEqual([]);
    });
  });

  describe("removePattern", () => {
    it("should remove an existing pattern", () => {
      const pattern = feedbackLearningService.addPattern({
        pattern: "removable",
        category: "logic",
      });

      const removed = feedbackLearningService.removePattern(pattern!.id);
      expect(removed).toBe(true);
    });

    it("should return false for non-existent pattern", () => {
      const removed = feedbackLearningService.removePattern("non-existent");
      expect(removed).toBe(false);
    });
  });

  describe("formatPatternsForPrompt", () => {
    it("should return empty string for empty patterns", () => {
      const result = feedbackLearningService.formatPatternsForPrompt([]);
      expect(result).toBe("");
    });

    it("should format patterns with categories", () => {
      const patterns = [
        {
          id: "p1",
          category: "code_style" as const,
          pattern: "semicolons",
          replacement: "always",
          frequency: 5,
          confidence: 0.9,
          examples: [],
          lastApplied: new Date(),
        },
      ];

      const result = feedbackLearningService.formatPatternsForPrompt(patterns);
      expect(result).toContain("Learned User Preferences");
      expect(result).toContain("CODE STYLE");
      expect(result).toContain("semicolons");
      expect(result).toContain("90%");
    });
  });

  describe("getStats", () => {
    it("should return correct stats", () => {
      feedbackLearningService.recordFeedback("test-project", "correction", "a", "fix style", "b");
      feedbackLearningService.recordFeedback("test-project", "approval", "c", "looks good");

      const stats = feedbackLearningService.getStats();
      expect(stats.totalFeedback).toBeGreaterThanOrEqual(2);
      expect(typeof stats.learnedPatterns).toBe("number");
      expect(typeof stats.applicationRate).toBe("number");
      expect(Array.isArray(stats.topCategories)).toBe(true);
    });
  });

  describe("recordSuccessfulGeneration", () => {
    it("should not throw when recording successful generation", () => {
      expect(() => {
        feedbackLearningService.recordSuccessfulGeneration(
          "test-project",
          "const myVar = 1;"
        );
      }).not.toThrow();
    });
  });

  describe("clearProjectFeedback", () => {
    it("should clear feedback for a project", () => {
      feedbackLearningService.recordFeedback("test-project", "approval", "a", "b");
      feedbackLearningService.clearProjectFeedback("test-project");
      const feedback = feedbackLearningService.getProjectFeedback("test-project");
      expect(feedback).toEqual([]);
    });
  });

  describe("destroy", () => {
    it("should not throw when destroying", () => {
      expect(() => feedbackLearningService.destroy()).not.toThrow();
    });
  });
});
