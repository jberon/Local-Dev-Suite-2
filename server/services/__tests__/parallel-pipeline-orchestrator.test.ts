import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: () => any) => fn(),
}));
vi.mock("../model-pool-manager.service", () => ({
  modelPoolManager: {
    checkout: vi.fn().mockResolvedValue({
      slotId: "slot-1",
      model: "test-model",
      client: {},
      release: vi.fn(),
    }),
    checkoutImmediate: vi.fn().mockReturnValue(null),
    releaseSlot: vi.fn(),
  },
}));

import { parallelPipelineOrchestrator } from "../parallel-pipeline-orchestrator.service";
import { modelPoolManager } from "../model-pool-manager.service";

const mockCheckout = modelPoolManager.checkout as ReturnType<typeof vi.fn>;

describe("ParallelPipelineOrchestratorService", () => {
  const svc = parallelPipelineOrchestrator;

  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckout.mockResolvedValue({
      slotId: "slot-1",
      model: "test-model",
      client: {},
      release: vi.fn(),
    });
  });

  describe("executePipeline", () => {
    it("should execute a simple pipeline with no dependencies", async () => {
      const definition = {
        id: "pipe-1",
        name: "Simple Pipeline",
        steps: [
          {
            name: "step-a",
            role: "any" as const,
            dependencies: [],
            execute: vi.fn().mockResolvedValue({ success: true, output: "done" }),
          },
        ],
      };

      const state = await svc.executePipeline(definition);
      expect(state.status).toBe("completed");
      expect(state.progress).toBe(100);
      expect(definition.steps[0].execute).toHaveBeenCalled();
    });

    it("should execute steps with dependencies in order", async () => {
      const order: string[] = [];
      const definition = {
        id: "pipe-2",
        name: "Dependency Pipeline",
        steps: [
          {
            name: "first",
            role: "planner" as const,
            dependencies: [],
            execute: vi.fn().mockImplementation(async () => {
              order.push("first");
              return { success: true };
            }),
          },
          {
            name: "second",
            role: "builder" as const,
            dependencies: ["first"],
            execute: vi.fn().mockImplementation(async () => {
              order.push("second");
              return { success: true };
            }),
          },
        ],
      };

      const state = await svc.executePipeline(definition);
      expect(state.status).toBe("completed");
      expect(order).toEqual(["first", "second"]);
    });

    it("should handle step failure", async () => {
      const definition = {
        id: "pipe-3",
        name: "Failing Pipeline",
        steps: [
          {
            name: "failing-step",
            role: "any" as const,
            dependencies: [],
            execute: vi.fn().mockResolvedValue({ success: false, error: "boom" }),
          },
        ],
      };

      const state = await svc.executePipeline(definition);
      expect(state.status).toBe("failed");
    });

    it("should skip dependent steps when a dependency fails", async () => {
      const definition = {
        id: "pipe-4",
        name: "Skip Pipeline",
        steps: [
          {
            name: "fail-first",
            role: "any" as const,
            dependencies: [],
            execute: vi.fn().mockResolvedValue({ success: false, error: "fail" }),
          },
          {
            name: "depends-on-first",
            role: "any" as const,
            dependencies: ["fail-first"],
            execute: vi.fn().mockResolvedValue({ success: true }),
          },
        ],
      };

      const state = await svc.executePipeline(definition);
      expect(state.status).toBe("failed");
      expect(state.steps.get("depends-on-first")!.status).toBe("skipped");
      expect(definition.steps[1].execute).not.toHaveBeenCalled();
    });

    it("should handle step execution errors", async () => {
      const definition = {
        id: "pipe-5",
        name: "Error Pipeline",
        steps: [
          {
            name: "error-step",
            role: "any" as const,
            dependencies: [],
            execute: vi.fn().mockRejectedValue(new Error("unexpected error")),
          },
        ],
      };

      const state = await svc.executePipeline(definition);
      expect(state.status).toBe("failed");
    });

    it("should handle no slot available", async () => {
      mockCheckout.mockResolvedValue(null);
      const definition = {
        id: "pipe-6",
        name: "No Slot Pipeline",
        steps: [
          {
            name: "no-slot-step",
            role: "any" as const,
            dependencies: [],
            execute: vi.fn().mockResolvedValue({ success: true }),
          },
        ],
      };

      const state = await svc.executePipeline(definition);
      expect(state.status).toBe("failed");
      expect(definition.steps[0].execute).not.toHaveBeenCalled();
    });
  });

  describe("validatePipeline", () => {
    it("should throw on unknown dependency", () => {
      expect(() =>
        svc.executePipeline({
          id: "pipe-bad-dep",
          name: "Bad Dep",
          steps: [
            { name: "a", role: "any", dependencies: ["nonexistent"], execute: vi.fn() },
          ],
        })
      ).rejects.toThrow('depends on unknown step "nonexistent"');
    });

    it("should throw on cyclic dependencies", async () => {
      await expect(
        svc.executePipeline({
          id: "pipe-cycle",
          name: "Cycle",
          steps: [
            { name: "a", role: "any", dependencies: ["b"], execute: vi.fn() },
            { name: "b", role: "any", dependencies: ["a"], execute: vi.fn() },
          ],
        })
      ).rejects.toThrow("cyclic dependencies");
    });
  });

  describe("cancelPipeline", () => {
    it("should cancel a running pipeline", async () => {
      let resolve: () => void;
      const hangingPromise = new Promise<void>(r => { resolve = r; });

      const definition = {
        id: "pipe-cancel",
        name: "Cancel Pipeline",
        steps: [
          {
            name: "long-step",
            role: "any" as const,
            dependencies: [],
            execute: vi.fn().mockImplementation(async () => {
              await hangingPromise;
              return { success: true };
            }),
          },
        ],
      };

      const execPromise = svc.executePipeline(definition);

      await new Promise(r => setTimeout(r, 50));
      const cancelled = svc.cancelPipeline("pipe-cancel");
      expect(cancelled).toBe(true);

      resolve!();
      await execPromise;
    });

    it("should return false for nonexistent pipeline", () => {
      expect(svc.cancelPipeline("nonexistent")).toBe(false);
    });
  });

  describe("getPipelineState", () => {
    it("should return undefined for nonexistent pipeline", () => {
      expect(svc.getPipelineState("nonexistent")).toBeUndefined();
    });
  });

  describe("event emitting", () => {
    it("should support on/off for listeners", () => {
      const listener = vi.fn();
      svc.on("pipeline:progress", listener);
      svc.off("pipeline:progress", listener);
    });
  });

  describe("getAllPipelines and getActivePipelines", () => {
    it("should return arrays", () => {
      expect(svc.getAllPipelines()).toBeInstanceOf(Array);
      expect(svc.getActivePipelines()).toBeInstanceOf(Array);
    });
  });

  it("should handle destroy gracefully", () => {
    expect(() => svc.destroy()).not.toThrow();
  });
});
