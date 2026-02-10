import { describe, it, expect, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));

import { multiStepReasoningService } from "../multi-step-reasoning.service";

describe("MultiStepReasoningService", () => {
  describe("decomposeTask", () => {
    it("should decompose a simple task", () => {
      const result = multiStepReasoningService.decomposeTask("proj-1", "Fix a button");
      expect(result.chain).toBeDefined();
      expect(result.chain.projectId).toBe("proj-1");
      expect(result.chain.objective).toBe("Fix a button");
      expect(result.chain.status).toBe("pending");
      expect(result.estimatedSteps).toBeGreaterThan(0);
      expect(result.estimatedTokens).toBeGreaterThan(0);
      expect(result.complexity).toBe("simple");
    });

    it("should create more steps for complex tasks", () => {
      const simple = multiStepReasoningService.decomposeTask("p1", "Fix typo");
      const complex = multiStepReasoningService.decomposeTask(
        "p2",
        "Integrate and refactor the full-stack migrate optimize system with multiple requirements",
        { files: ["a.ts", "b.ts", "c.ts", "d.ts", "e.ts", "f.ts"], requirements: ["r1", "r2", "r3", "r4"] }
      );
      expect(complex.estimatedSteps).toBeGreaterThan(simple.estimatedSteps);
      expect(complex.complexity).toBe("complex");
    });

    it("should add integration step when files are provided", () => {
      const result = multiStepReasoningService.decomposeTask(
        "p3", "Build feature", { files: ["src/index.ts"] }
      );
      const hasIntegrate = result.chain.steps.some(s => s.type === "integrate");
      expect(hasIntegrate).toBe(true);
    });

    it("should store the chain and allow retrieval", () => {
      const result = multiStepReasoningService.decomposeTask("p4", "Test task");
      const chain = multiStepReasoningService.getChain(result.chain.id);
      expect(chain).toBeDefined();
      expect(chain!.id).toBe(result.chain.id);
    });
  });

  describe("getChainProgress", () => {
    it("should return zero progress for nonexistent chain", () => {
      const progress = multiStepReasoningService.getChainProgress("nonexistent");
      expect(progress.completed).toBe(0);
      expect(progress.total).toBe(0);
      expect(progress.percentage).toBe(0);
    });

    it("should return progress for existing chain", () => {
      const result = multiStepReasoningService.decomposeTask("p5", "Some task");
      const progress = multiStepReasoningService.getChainProgress(result.chain.id);
      expect(progress.total).toBeGreaterThan(0);
      expect(progress.completed).toBe(0);
      expect(progress.percentage).toBe(0);
    });
  });

  describe("executeStep", () => {
    it("should fail for nonexistent chain", async () => {
      const result = await multiStepReasoningService.executeStep(
        "bad-chain", "bad-step", async () => "output"
      );
      expect(result.success).toBe(false);
      expect(result.validationErrors).toContain("Chain not found");
    });

    it("should fail for nonexistent step", async () => {
      const decomp = multiStepReasoningService.decomposeTask("p6", "Task");
      const result = await multiStepReasoningService.executeStep(
        decomp.chain.id, "bad-step", async () => "output"
      );
      expect(result.success).toBe(false);
      expect(result.validationErrors).toContain("Step not found");
    });

    it("should execute a step with sufficient output", async () => {
      const decomp = multiStepReasoningService.decomposeTask("p7", "Build a component");
      const firstStep = decomp.chain.steps[0];
      const result = await multiStepReasoningService.executeStep(
        decomp.chain.id,
        firstStep.id,
        async () => "This is a detailed plan with const variables and function definitions and proper structure for the implementation that needs to be done in this project."
      );
      expect(result.success).toBe(true);
      expect(result.validationPassed).toBe(true);
      expect(result.output.length).toBeGreaterThan(0);
    });

    it("should fail validation for too-short output", async () => {
      const decomp = multiStepReasoningService.decomposeTask("p8", "Build");
      const firstStep = decomp.chain.steps[0];
      const result = await multiStepReasoningService.executeStep(
        decomp.chain.id, firstStep.id, async () => "short"
      );
      expect(result.success).toBe(false);
      expect(result.validationErrors.length).toBeGreaterThan(0);
    });

    it("should handle executor errors", async () => {
      const decomp = multiStepReasoningService.decomposeTask("p9", "Task");
      const firstStep = decomp.chain.steps[0];
      const result = await multiStepReasoningService.executeStep(
        decomp.chain.id,
        firstStep.id,
        async () => { throw new Error("LLM failure"); }
      );
      expect(result.success).toBe(false);
      expect(result.validationErrors).toContain("LLM failure");
    });

    it("should fail if dependency is not completed", async () => {
      const decomp = multiStepReasoningService.decomposeTask("p10", "Build a thing");
      const stepsWithDep = decomp.chain.steps.filter(s => s.dependencies.length > 0);
      if (stepsWithDep.length > 0) {
        const result = await multiStepReasoningService.executeStep(
          decomp.chain.id, stepsWithDep[0].id, async () => "output"
        );
        expect(result.success).toBe(false);
        expect(result.validationErrors[0]).toContain("not completed");
      }
    });
  });

  describe("skipStep", () => {
    it("should skip a step", () => {
      const decomp = multiStepReasoningService.decomposeTask("p11", "Task");
      const firstStep = decomp.chain.steps[0];
      const result = multiStepReasoningService.skipStep(decomp.chain.id, firstStep.id, "Not needed");
      expect(result).toBe(true);
      const chain = multiStepReasoningService.getChain(decomp.chain.id);
      expect(chain!.steps[0].status).toBe("skipped");
    });

    it("should return false for nonexistent chain", () => {
      expect(multiStepReasoningService.skipStep("bad", "bad", "reason")).toBe(false);
    });
  });

  describe("abortChain", () => {
    it("should abort a chain", () => {
      const decomp = multiStepReasoningService.decomposeTask("p12", "Task");
      const result = multiStepReasoningService.abortChain(decomp.chain.id);
      expect(result).toBe(true);
      const chain = multiStepReasoningService.getChain(decomp.chain.id);
      expect(chain!.status).toBe("failed");
    });

    it("should return false for nonexistent chain", () => {
      expect(multiStepReasoningService.abortChain("nonexistent")).toBe(false);
    });
  });

  it("should handle destroy gracefully", () => {
    expect(() => multiStepReasoningService.destroy()).not.toThrow();
  });
});
