import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../db", () => ({ db: null }));

import { promptDecomposerService } from "../prompt-decomposer.service";

describe("PromptDecomposerService", () => {
  let service: typeof promptDecomposerService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = promptDecomposerService;
  });

  describe("analyzeComplexity", () => {
    it("should return low score for simple prompt", () => {
      const result = service.analyzeComplexity("Make a red box");
      expect(result.score).toBeLessThan(8);
    });

    it("should return higher score for complex prompts", () => {
      const result = service.analyzeComplexity(
        "Build an e-commerce app with login, signup, payment via Stripe, dashboard with charts, real-time chat, drag and drop kanban board, search and filter functionality, admin panel, and dark mode toggle"
      );
      expect(result.score).toBeGreaterThan(8);
      expect(result.categories.length).toBeGreaterThan(0);
    });

    it("should detect feature count", () => {
      const result = service.analyzeComplexity("Build a dashboard with login and search filter");
      expect(result.featureCount).toBeGreaterThan(0);
    });

    it("should add score for long prompts with many sentences", () => {
      const longPrompt = Array(10).fill("Build something with a feature. This is important and detailed.").join(" ");
      const result = service.analyzeComplexity(longPrompt);
      expect(result.score).toBeGreaterThan(0);
    });
  });

  describe("decompose", () => {
    it("should not decompose simple prompts", () => {
      const result = service.decompose("Make a button");
      expect(result.shouldDecompose).toBe(false);
      expect(result.steps).toHaveLength(0);
    });

    it("should decompose complex prompts into steps", () => {
      const result = service.decompose(
        "Build an app with login authentication, dashboard with analytics charts, sidebar navigation, contact form with validation, search and filter, Stripe payment checkout, and drag and drop kanban"
      );
      expect(result.shouldDecompose).toBe(true);
      expect(result.steps.length).toBeGreaterThan(1);
    });

    it("should include original prompt in result", () => {
      const prompt = "Just a simple card";
      const result = service.decompose(prompt);
      expect(result.originalPrompt).toBe(prompt);
    });

    it("should estimate token savings for decomposed prompts", () => {
      const result = service.decompose(
        "Build a full-stack application with authentication login signup, REST API endpoints, database storage, dashboard analytics, and payment stripe checkout integration"
      );
      if (result.shouldDecompose) {
        expect(result.estimatedTokenSavings).toBeGreaterThan(0);
      }
    });
  });

  describe("buildSequentialPrompts", () => {
    it("should return original prompt when not decomposed", () => {
      const decomposition = {
        shouldDecompose: false,
        complexityScore: 3,
        originalPrompt: "simple prompt",
        steps: [],
        estimatedTokenSavings: 0,
        reason: "too simple",
      };
      const prompts = service.buildSequentialPrompts(decomposition);
      expect(prompts).toEqual(["simple prompt"]);
    });

    it("should generate sequential prompts for decomposed result", () => {
      const decomposition = service.decompose(
        "Build an app with login authentication, dashboard analytics charts, sidebar navigation, contact form validation, search and filter, Stripe payment, drag and drop"
      );
      if (decomposition.shouldDecompose) {
        const prompts = service.buildSequentialPrompts(decomposition);
        expect(prompts.length).toBe(decomposition.steps.length);
        expect(prompts[0]).toContain("foundation");
      }
    });
  });

  describe("estimateContextWindow", () => {
    it("should return a positive number", () => {
      const step = {
        id: 1,
        description: "Test step",
        prompt: "Build a login form",
        dependsOn: [] as number[],
        estimatedComplexity: "medium" as const,
        category: "auth" as const,
      };
      const estimate = service.estimateContextWindow(step);
      expect(estimate).toBeGreaterThan(0);
    });

    it("should give higher estimates for complex categories", () => {
      const authStep = {
        id: 1,
        description: "Auth",
        prompt: "Build authentication",
        dependsOn: [] as number[],
        estimatedComplexity: "high" as const,
        category: "auth" as const,
      };
      const stylingStep = {
        id: 2,
        description: "Style",
        prompt: "Build authentication",
        dependsOn: [] as number[],
        estimatedComplexity: "low" as const,
        category: "styling" as const,
      };
      expect(service.estimateContextWindow(authStep)).toBeGreaterThan(
        service.estimateContextWindow(stylingStep)
      );
    });
  });

  describe("optimizeForContextWindow", () => {
    it("should return unmodified result when not decomposed", () => {
      const input = {
        shouldDecompose: false,
        complexityScore: 2,
        originalPrompt: "x",
        steps: [],
        estimatedTokenSavings: 0,
        reason: "simple",
      };
      const result = service.optimizeForContextWindow(input, 8192);
      expect(result).toEqual(input);
    });
  });

  describe("destroy", () => {
    it("should not throw", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
