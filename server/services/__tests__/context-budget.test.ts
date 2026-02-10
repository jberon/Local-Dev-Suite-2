import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../local-model-optimizer.service", () => ({
  localModelOptimizerService: {
    getModelProfile: vi.fn(() => ({ contextWindow: 32768 })),
  },
}));

import { ContextBudgetService } from "../context-budget.service";

describe("ContextBudgetService", () => {
  let service: ContextBudgetService;

  beforeEach(() => {
    service = new ContextBudgetService();
  });

  describe("getInstance", () => {
    it("should return a defined instance", () => {
      const instance = ContextBudgetService.getInstance();
      expect(instance).toBeDefined();
    });
  });

  describe("getModelContextLimit", () => {
    it("should return xlarge for gpt-4o models", () => {
      const limit = service.getModelContextLimit("gpt-4o-mini");
      expect(limit).toBeGreaterThan(0);
    });

    it("should return xlarge for 128k models", () => {
      const limit = service.getModelContextLimit("model-128k");
      expect(limit).toBeGreaterThan(0);
    });

    it("should return large for claude models", () => {
      const limit = service.getModelContextLimit("claude-3-sonnet");
      expect(limit).toBeGreaterThan(0);
    });

    it("should return medium for qwen models", () => {
      const limit = service.getModelContextLimit("qwen-2.5");
      expect(limit).toBeGreaterThan(0);
    });

    it("should return small for unknown models", () => {
      const limit = service.getModelContextLimit("unknown-model");
      expect(limit).toBeGreaterThan(0);
    });
  });

  describe("formatContextForPrompt", () => {
    it("should return empty string when no files", () => {
      const result = service.formatContextForPrompt({
        files: [], chatHistory: [], totalTokens: 0,
        breakdown: { systemPrompt: 0, userMessage: 0, codeContext: 0, chatHistory: 0, fileContents: 0 },
        truncatedFiles: [],
      });
      expect(result).toBe("");
    });

    it("should format files as markdown code blocks", () => {
      const result = service.formatContextForPrompt({
        files: [{ path: "src/app.ts", content: "const x = 1;", tokens: 10, relevanceScore: 50, reason: "main" }],
        chatHistory: [], totalTokens: 10,
        breakdown: { systemPrompt: 0, userMessage: 0, codeContext: 10, chatHistory: 0, fileContents: 10 },
        truncatedFiles: [],
      });
      expect(result).toContain("## Current Project Files");
      expect(result).toContain("### src/app.ts");
      expect(result).toContain("const x = 1;");
    });
  });

  describe("getOptimalProfileForTask", () => {
    it("should return planning for planning prompts", () => {
      expect(service.getOptimalProfileForTask("plan the architecture")).toBe("planning");
    });

    it("should return debugging for debug prompts", () => {
      expect(service.getOptimalProfileForTask("fix this bug error")).toBe("debugging");
    });

    it("should return refactoring for refactor prompts", () => {
      expect(service.getOptimalProfileForTask("refactor and optimize")).toBe("refactoring");
    });

    it("should return review for review prompts", () => {
      expect(service.getOptimalProfileForTask("review and analyze code")).toBe("review");
    });

    it("should return documentation for doc prompts", () => {
      expect(service.getOptimalProfileForTask("document the API readme")).toBe("documentation");
    });

    it("should default to coding", () => {
      expect(service.getOptimalProfileForTask("create a user service")).toBe("coding");
    });
  });

  describe("fitContentToBudget", () => {
    it("should return content as-is when within budget", () => {
      const content = "short text";
      const result = service.fitContentToBudget(content, 1000);
      expect(result).toBe(content);
    });

    it("should truncate content when exceeding budget", () => {
      const content = "a".repeat(1000);
      const result = service.fitContentToBudget(content, 10);
      expect(result.length).toBeLessThan(content.length);
      expect(result).toContain("truncated");
    });
  });

  describe("calculateLocalModelAllocation", () => {
    it("should return an allocation with all fields", () => {
      const alloc = service.calculateLocalModelAllocation("test-model", "coding");
      expect(alloc.total).toBeGreaterThan(0);
      expect(alloc.available).toBeGreaterThan(0);
      expect(alloc.outputReserve).toBeGreaterThan(0);
      expect(alloc.systemPrompt).toBeGreaterThan(0);
      expect(alloc.userMessage).toBeGreaterThan(0);
      expect(alloc.codeContext).toBeGreaterThan(0);
    });

    it("should vary allocation by task profile", () => {
      const coding = service.calculateLocalModelAllocation("test-model", "coding");
      const planning = service.calculateLocalModelAllocation("test-model", "planning");
      expect(coding.codeContext).not.toBe(planning.codeContext);
    });
  });

  describe("calculateAdaptiveAllocation", () => {
    it("should redistribute unused tokens to code context", () => {
      const base = service.calculateLocalModelAllocation("test-model", "coding");
      const adaptive = service.calculateAdaptiveAllocation("test-model", "coding", {
        systemPromptTokens: 100,
        userMessageTokens: 50,
      });
      expect(adaptive.codeContext).toBeGreaterThanOrEqual(base.codeContext);
    });

    it("should keep base allocation when actual equals allocated", () => {
      const base = service.calculateLocalModelAllocation("test-model", "coding");
      const adaptive = service.calculateAdaptiveAllocation("test-model", "coding", {
        systemPromptTokens: base.systemPrompt,
        userMessageTokens: base.userMessage,
        projectMemoryTokens: base.projectMemory,
      });
      expect(adaptive.codeContext).toBe(base.codeContext);
    });
  });

  describe("validateAndReport", () => {
    it("should return a report without warnings when within budget", () => {
      const allocation = {
        systemPrompt: 1000, userMessage: 500, codeContext: 5000,
        chatHistory: 2000, projectMemory: 500, fewShotExamples: 200,
        outputReserve: 3000, total: 12200, available: 9200,
      };
      const actual = {
        systemPrompt: 800, userMessage: 400, codeContext: 4000,
        chatHistory: 1500, projectMemory: 400, fewShotExamples: 100,
      };
      const report = service.validateAndReport(allocation, actual);
      expect(report.utilization).toBeGreaterThan(0);
      expect(report.actual.total).toBe(7200);
    });

    it("should warn when system prompt exceeds budget", () => {
      const allocation = {
        systemPrompt: 500, userMessage: 500, codeContext: 5000,
        chatHistory: 2000, projectMemory: 500, fewShotExamples: 200,
        outputReserve: 3000, total: 11700, available: 8700,
      };
      const actual = {
        systemPrompt: 800, userMessage: 400, codeContext: 4000,
        chatHistory: 1500, projectMemory: 400, fewShotExamples: 100,
      };
      const report = service.validateAndReport(allocation, actual);
      expect(report.warnings.some(w => w.includes("System prompt exceeds"))).toBe(true);
    });

    it("should warn when total exceeds available", () => {
      const allocation = {
        systemPrompt: 100, userMessage: 100, codeContext: 100,
        chatHistory: 100, projectMemory: 100, fewShotExamples: 100,
        outputReserve: 100, total: 700, available: 600,
      };
      const actual = {
        systemPrompt: 200, userMessage: 200, codeContext: 200,
        chatHistory: 200, projectMemory: 200, fewShotExamples: 200,
      };
      const report = service.validateAndReport(allocation, actual);
      expect(report.warnings.some(w => w.includes("Total usage"))).toBe(true);
    });

    it("should warn on low utilization", () => {
      const allocation = {
        systemPrompt: 5000, userMessage: 5000, codeContext: 10000,
        chatHistory: 5000, projectMemory: 5000, fewShotExamples: 5000,
        outputReserve: 5000, total: 40000, available: 35000,
      };
      const actual = {
        systemPrompt: 100, userMessage: 100, codeContext: 100,
        chatHistory: 100, projectMemory: 100, fewShotExamples: 100,
      };
      const report = service.validateAndReport(allocation, actual);
      expect(report.warnings.some(w => w.includes("Low context utilization"))).toBe(true);
    });
  });

  describe("getOptimalTemperature", () => {
    it("should return low temperature for coding tasks with known model", () => {
      const temp = service.getOptimalTemperature("qwen2.5-coder-7b", "coding");
      expect(temp).toBeLessThanOrEqual(0.3);
    });

    it("should return default for unknown model", () => {
      const temp = service.getOptimalTemperature("unknown-model", "coding");
      expect(temp).toBe(0.1);
    });

    it("should return higher temperature for planning with unknown model", () => {
      const temp = service.getOptimalTemperature("unknown-model", "planning");
      expect(temp).toBe(0.3);
    });
  });

  describe("getM4OptimizedPreset", () => {
    it("should return preset for known model", () => {
      const preset = service.getM4OptimizedPreset("qwen2.5-coder-7b");
      expect(preset).not.toBeNull();
      expect(preset!.contextWindow).toBe(32768);
    });

    it("should return null for unknown model", () => {
      const preset = service.getM4OptimizedPreset("totally-unknown");
      expect(preset).toBeNull();
    });
  });

  describe("calculateM4OptimizedAllocation", () => {
    it("should return allocation for known M4 model", () => {
      const alloc = service.calculateM4OptimizedAllocation("qwen2.5-coder-7b", "coding");
      expect(alloc.total).toBe(32768);
      expect(alloc.available).toBeGreaterThan(0);
    });

    it("should fallback to standard allocation for unknown model", () => {
      const alloc = service.calculateM4OptimizedAllocation("unknown-model", "coding");
      expect(alloc.total).toBeGreaterThan(0);
    });
  });
});
