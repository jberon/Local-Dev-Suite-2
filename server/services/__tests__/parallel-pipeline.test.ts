import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: Function) => fn(),
}));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: unknown) => (e instanceof Error ? e.message : String(e)),
}));
vi.mock("../model-pool-manager.service", () => ({
  modelPoolManager: {
    getAvailableSlotCount: vi.fn().mockReturnValue(3),
    checkout: vi.fn().mockResolvedValue(null),
    checkoutImmediate: vi.fn().mockReturnValue(null),
    releaseSlot: vi.fn(),
    markSlotTask: vi.fn(),
    getStats: vi.fn().mockReturnValue({
      totalSlots: 3,
      availableSlots: 3,
      busySlots: 0,
      models: [],
    }),
  },
}));
vi.mock("../pipeline.service", () => ({
  pipelineService: {
    startPipeline: vi.fn().mockResolvedValue(undefined),
    getPipeline: vi.fn().mockResolvedValue({ id: "pipe-1", status: "running", config: {} }),
    updateProgress: vi.fn().mockResolvedValue(undefined),
    getProgress: vi.fn().mockResolvedValue({
      pipelineId: "pipe-1",
      totalChunks: 0,
      completedChunks: 0,
      failedChunks: 0,
      percentage: 100,
    }),
    updateStats: vi.fn().mockResolvedValue(undefined),
  },
}));
vi.mock("../chunk.service", () => ({
  chunkService: {
    getParallelReadyChunks: vi.fn().mockResolvedValue([]),
    getPipelineChunks: vi.fn().mockResolvedValue([]),
    updateChunkStatus: vi.fn().mockResolvedValue(undefined),
    incrementRetry: vi.fn().mockResolvedValue(undefined),
  },
}));
vi.mock("@shared/schema", () => ({
  generationChunks: { $inferSelect: {} },
}));
vi.mock("../../llm-client", () => ({
  generateCompletion: vi.fn(),
}));

import { parallelPipelineService } from "../parallel-pipeline.service";

describe("ParallelPipelineService", () => {
  const service = parallelPipelineService as any;

  beforeEach(() => {
    service.destroy();
  });

  describe("configure / getConfig", () => {
    it("returns default config", () => {
      const config = service.getConfig();
      expect(config.enabled).toBe(true);
      expect(config.maxConcurrentChunks).toBe(3);
      expect(config.enableLookahead).toBe(true);
    });

    it("merges partial config", () => {
      service.configure({ maxConcurrentChunks: 5, enableLookahead: false });
      const config = service.getConfig();
      expect(config.maxConcurrentChunks).toBe(5);
      expect(config.enableLookahead).toBe(false);
      expect(config.enabled).toBe(true);
    });
  });

  describe("onStateChange", () => {
    it("registers and calls state listener", () => {
      const listener = vi.fn();
      const unsub = service.onStateChange(listener);
      (service as any).notifyStateChange();
      expect(listener).toHaveBeenCalledTimes(1);
      unsub();
    });

    it("unsubscribes listener", () => {
      const listener = vi.fn();
      const unsub = service.onStateChange(listener);
      unsub();
      (service as any).notifyStateChange();
      expect(listener).not.toHaveBeenCalled();
    });

    it("handles listener errors gracefully", () => {
      const badListener = vi.fn().mockImplementation(() => {
        throw new Error("listener fail");
      });
      service.onStateChange(badListener);
      expect(() => (service as any).notifyStateChange()).not.toThrow();
    });
  });

  describe("getExecutionState", () => {
    it("returns initial state", () => {
      const state = service.getExecutionState();
      expect(state.pipelineId).toBe("");
      expect(state.activeStreams).toEqual([]);
      expect(state.completedStreams).toEqual([]);
      expect(state.speedup).toBe(1);
    });
  });

  describe("getLookaheadResult", () => {
    it("returns null for unknown chunk", () => {
      expect(service.getLookaheadResult("unknown")).toBeNull();
    });
  });

  describe("runParallelPipeline", () => {
    it("completes with no ready chunks", async () => {
      const executor = vi.fn();
      const result = await service.runParallelPipeline("pipe-1", executor);
      expect(result).toBeDefined();
      expect(executor).not.toHaveBeenCalled();
    });

    it("throws when pipeline not found", async () => {
      const { pipelineService } = await import("../pipeline.service");
      vi.mocked(pipelineService.getPipeline).mockResolvedValueOnce(null as any);
      vi.mocked(pipelineService.startPipeline).mockResolvedValueOnce(undefined);
      const executor = vi.fn();
      await expect(service.runParallelPipeline("pipe-missing", executor)).rejects.toThrow("not found");
    });
  });

  describe("destroy", () => {
    it("clears all state", () => {
      service.destroy();
      const state = service.getExecutionState();
      expect(state.activeStreams).toEqual([]);
      expect(state.completedStreams).toEqual([]);
    });
  });
});
