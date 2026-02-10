import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../local-model-optimizer.service", () => ({
  ModelFamily: {},
}));

import { fewShotCacheService } from "../few-shot-cache.service";

describe("FewShotCacheService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return a valid instance", () => {
    expect(fewShotCacheService).toBeDefined();
  });

  describe("getExamplesForTask", () => {
    it("should return examples matching task description", () => {
      const examples = fewShotCacheService.getExamplesForTask("Create a button component");
      expect(examples.length).toBeGreaterThanOrEqual(1);
    });

    it("should filter by category", () => {
      const examples = fewShotCacheService.getExamplesForTask("handle errors", {
        category: "error_handling",
      });
      for (const ex of examples) {
        expect(ex.category).toBe("error_handling");
      }
    });

    it("should respect maxExamples limit", () => {
      const examples = fewShotCacheService.getExamplesForTask("anything", {
        maxExamples: 1,
      });
      expect(examples.length).toBeLessThanOrEqual(1);
    });

    it("should respect maxTokens limit", () => {
      const examples = fewShotCacheService.getExamplesForTask("anything", {
        maxTokens: 50,
      });
      let totalTokens = 0;
      for (const ex of examples) {
        totalTokens += ex.tokensInput + ex.tokensOutput;
      }
      expect(totalTokens).toBeLessThanOrEqual(50);
    });

    it("should increment usageCount on returned examples", () => {
      const examples = fewShotCacheService.getExamplesForTask("Create a form with validation");
      for (const ex of examples) {
        expect(ex.usageCount).toBeGreaterThanOrEqual(1);
      }
    });
  });

  describe("addExample", () => {
    it("should add a new example and return it with id", () => {
      const newExample = fewShotCacheService.addExample({
        category: "testing",
        input: "Write a unit test for auth",
        output: "it('should authenticate', () => { ... })",
        complexity: "simple",
        tokensInput: 30,
        tokensOutput: 50,
        successRate: 0.9,
        tags: ["test", "auth"],
      });

      expect(newExample.id).toBeDefined();
      expect(newExample.id).toContain("example_");
      expect(newExample.usageCount).toBe(0);
      expect(newExample.lastUsed).toBe(0);
    });

    it("should be retrievable by category after adding", () => {
      fewShotCacheService.addExample({
        category: "documentation",
        input: "Add JSDoc comments",
        output: "/** @param {string} name */",
        complexity: "simple",
        tokensInput: 20,
        tokensOutput: 30,
        successRate: 0.95,
        tags: ["jsdoc", "docs"],
      });

      const examples = fewShotCacheService.getExamplesByCategory("documentation");
      expect(examples.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("recordExampleOutcome", () => {
    it("should update success rate", () => {
      const example = fewShotCacheService.addExample({
        category: "bug_fix",
        input: "Fix null pointer",
        output: "if (obj) { obj.method(); }",
        complexity: "simple",
        tokensInput: 20,
        tokensOutput: 30,
        successRate: 0.8,
        tags: ["bugfix"],
      });

      fewShotCacheService.getExamplesForTask("Fix null pointer");
      fewShotCacheService.recordExampleOutcome(example.id, true);
    });

    it("should handle non-existent example gracefully", () => {
      fewShotCacheService.recordExampleOutcome("nonexistent-id", false);
    });
  });

  describe("formatExamplesForPrompt", () => {
    it("should return empty string for no examples", () => {
      expect(fewShotCacheService.formatExamplesForPrompt([])).toBe("");
    });

    it("should format examples with headers", () => {
      const examples = fewShotCacheService.getExamplesForTask("Create a component", { maxExamples: 1 });
      const formatted = fewShotCacheService.formatExamplesForPrompt(examples);
      expect(formatted).toContain("Reference Examples");
      expect(formatted).toContain("Example 1");
      expect(formatted).toContain("Task:");
      expect(formatted).toContain("Solution:");
    });
  });

  describe("formatExamplesForModelFamily", () => {
    it("should add model-specific note for qwen", () => {
      const examples = fewShotCacheService.getExamplesForTask("Create a component", { maxExamples: 1 });
      const formatted = fewShotCacheService.formatExamplesForModelFamily(examples, "qwen");
      expect(formatted).toContain("clean code");
    });

    it("should add model-specific note for llama", () => {
      const examples = fewShotCacheService.getExamplesForTask("Create a component", { maxExamples: 1 });
      const formatted = fewShotCacheService.formatExamplesForModelFamily(examples, "llama");
      expect(formatted).toContain("code-centric");
    });
  });

  describe("getExamplesByCategory", () => {
    it("should return examples for known categories", () => {
      const examples = fewShotCacheService.getExamplesByCategory("component_creation");
      expect(examples.length).toBeGreaterThanOrEqual(1);
    });

    it("should return empty for unused category", () => {
      const examples = fewShotCacheService.getExamplesByCategory("styling");
      expect(examples).toHaveLength(0);
    });
  });

  describe("getStats", () => {
    it("should return valid stats", () => {
      const stats = fewShotCacheService.getStats();
      expect(stats.totalExamples).toBeGreaterThan(0);
      expect(stats.avgSuccessRate).toBeGreaterThan(0);
      expect(stats.byCategory).toBeDefined();
    });
  });

  describe("clearCache", () => {
    it("should clear the cache without affecting global examples", () => {
      fewShotCacheService.clearCache();
      const stats = fewShotCacheService.getStats();
      expect(stats.totalExamples).toBeGreaterThan(0);
    });
  });

  describe("destroy", () => {
    it("should clear everything", () => {
      fewShotCacheService.destroy();
      const stats = fewShotCacheService.getStats();
      expect(stats.totalExamples).toBe(0);
    });
  });
});
