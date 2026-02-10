import { describe, it, expect, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));

import { localModelOptimizerService } from "../local-model-optimizer.service";

describe("LocalModelOptimizerService", () => {
  describe("detectModelFamily", () => {
    it("should detect qwen family", () => {
      expect(localModelOptimizerService.detectModelFamily("qwen2.5-coder-7b")).toBe("qwen");
    });

    it("should detect ministral family", () => {
      expect(localModelOptimizerService.detectModelFamily("ministral-8b")).toBe("ministral");
    });

    it("should detect codellama family", () => {
      expect(localModelOptimizerService.detectModelFamily("codellama-7b")).toBe("codellama");
    });

    it("should detect llama family", () => {
      expect(localModelOptimizerService.detectModelFamily("llama-3.2-70b")).toBe("llama");
    });

    it("should detect deepseek family", () => {
      expect(localModelOptimizerService.detectModelFamily("deepseek-coder-33b")).toBe("deepseek");
    });

    it("should detect mistral family", () => {
      expect(localModelOptimizerService.detectModelFamily("mistral-7b")).toBe("mistral");
    });

    it("should detect phi family", () => {
      expect(localModelOptimizerService.detectModelFamily("phi-3")).toBe("phi");
    });

    it("should detect gemma family", () => {
      expect(localModelOptimizerService.detectModelFamily("gemma-2")).toBe("gemma");
    });

    it("should return unknown for unrecognized model", () => {
      expect(localModelOptimizerService.detectModelFamily("some-random-model")).toBe("unknown");
    });
  });

  describe("getModelProfile", () => {
    it("should return profile for known model", () => {
      const profile = localModelOptimizerService.getModelProfile("qwen2.5-coder-14b");
      expect(profile).toBeDefined();
      expect(profile.family).toBe("qwen");
      expect(profile.contextWindow).toBeGreaterThan(0);
    });

    it("should return default profile for unknown model", () => {
      const profile = localModelOptimizerService.getModelProfile("completely-unknown");
      expect(profile).toBeDefined();
      expect(profile.family).toBe("unknown");
      expect(profile.instructionFormat).toBe("plain");
    });
  });

  describe("calculateContextBudget", () => {
    it("should return valid budget for coding task", () => {
      const budget = localModelOptimizerService.calculateContextBudget("qwen2.5-coder-7b", "coding");
      expect(budget.total).toBeGreaterThan(0);
      expect(budget.outputReserve).toBeGreaterThan(0);
      expect(budget.codeContext).toBeGreaterThan(0);
      expect(budget.systemPrompt).toBeGreaterThan(0);
      expect(budget.codeContext).toBeGreaterThan(budget.systemPrompt);
    });

    it("should allocate more code context for review tasks", () => {
      const codingBudget = localModelOptimizerService.calculateContextBudget("qwen2.5-coder-7b", "coding");
      const reviewBudget = localModelOptimizerService.calculateContextBudget("qwen2.5-coder-7b", "review");
      expect(reviewBudget.codeContext).toBeGreaterThanOrEqual(codingBudget.codeContext);
    });

    it("should handle general task type", () => {
      const budget = localModelOptimizerService.calculateContextBudget("qwen2.5-coder-7b", "general");
      expect(budget.total).toBeGreaterThan(0);
    });

    it("should handle planning task type", () => {
      const budget = localModelOptimizerService.calculateContextBudget("qwen2.5-coder-7b", "planning");
      expect(budget.total).toBeGreaterThan(0);
    });
  });

  describe("getOptimalTemperature", () => {
    it("should return lower temperature for coding", () => {
      const codingTemp = localModelOptimizerService.getOptimalTemperature("qwen2.5-coder-7b", "coding");
      const generalTemp = localModelOptimizerService.getOptimalTemperature("qwen2.5-coder-7b", "general");
      expect(codingTemp).toBeLessThan(generalTemp);
    });

    it("should return valid temperature values", () => {
      const temp = localModelOptimizerService.getOptimalTemperature("qwen2.5-coder-7b", "review");
      expect(temp).toBeGreaterThanOrEqual(0);
      expect(temp).toBeLessThanOrEqual(1);
    });
  });

  describe("formatInstruction", () => {
    it("should format chatml instructions for qwen", () => {
      const result = localModelOptimizerService.formatInstruction("qwen2.5-coder-7b", "sys prompt", "user msg");
      expect(result.system).toBe("sys prompt");
      expect(result.user).toBe("user msg");
    });

    it("should format llama instructions", () => {
      const result = localModelOptimizerService.formatInstruction("llama-3.2-70b", "sys prompt", "user msg");
      expect(result.system).toContain("<<SYS>>");
      expect(result.user).toContain("[INST]");
    });

    it("should format plain instructions for unknown models", () => {
      const result = localModelOptimizerService.formatInstruction("unknown-model-xyz", "sys", "usr");
      expect(result.system).toBe("sys");
      expect(result.user).toBe("usr");
    });
  });

  describe("optimizePromptForModel", () => {
    it("should return an optimized prompt", () => {
      const result = localModelOptimizerService.optimizePromptForModel(
        "qwen2.5-coder-7b", "system", "user", "coding"
      );
      expect(result.systemPrompt).toContain("system");
      expect(result.userPrompt).toBeDefined();
      expect(typeof result.temperature).toBe("number");
      expect(typeof result.maxTokens).toBe("number");
      expect(result.stopSequences).toBeInstanceOf(Array);
    });

    it("should enhance system prompt for qwen coding", () => {
      const result = localModelOptimizerService.optimizePromptForModel(
        "qwen2.5-coder-7b", "You are a helper", "Write code", "coding"
      );
      expect(result.systemPrompt).toContain("IMPORTANT");
    });

    it("should enhance for ministral planning", () => {
      const result = localModelOptimizerService.optimizePromptForModel(
        "ministral-8b", "System", "Plan this", "planning"
      );
      expect(result.systemPrompt).toContain("step-by-step");
    });
  });

  describe("compressContext", () => {
    it("should return content unchanged if within token limit", () => {
      const short = "Hello world";
      const result = localModelOptimizerService.compressContext(short, 100000);
      expect(result).toBe(short);
    });

    it("should truncate content exceeding token limit", () => {
      const long = "x".repeat(50000);
      const result = localModelOptimizerService.compressContext(long, 10, false);
      expect(result.length).toBeLessThan(long.length);
      expect(result).toContain("[truncated]");
    });
  });

  describe("analyzePromptComplexity", () => {
    it("should classify simple prompts", () => {
      const result = localModelOptimizerService.analyzePromptComplexity("fix a typo");
      expect(result.complexity).toBe("simple");
      expect(result.suggestedModel).toBe("fast");
    });

    it("should classify complex prompts", () => {
      const result = localModelOptimizerService.analyzePromptComplexity(
        "build a full-stack api with database backend and optimize react frontend component testing"
      );
      expect(["moderate", "complex"]).toContain(result.complexity);
      expect(result.features.length).toBeGreaterThan(0);
    });

    it("should return estimated tokens", () => {
      const result = localModelOptimizerService.analyzePromptComplexity("Hello world");
      expect(result.estimatedTokens).toBeGreaterThan(0);
    });
  });

  describe("getRecommendedModelPairing", () => {
    it("should return planner, builder, and reviewer", () => {
      const pairing = localModelOptimizerService.getRecommendedModelPairing();
      expect(pairing.planner).toBeDefined();
      expect(pairing.builder).toBeDefined();
      expect(pairing.reviewer).toBeDefined();
    });
  });

  it("should handle destroy gracefully", () => {
    expect(() => localModelOptimizerService.destroy()).not.toThrow();
  });
});
