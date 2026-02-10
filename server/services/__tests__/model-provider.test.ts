import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

vi.mock("../llm-cache.service", () => ({
  LLMCacheService: {
    getInstance: vi.fn(() => ({
      get: vi.fn(() => null),
      set: vi.fn(),
      getStats: vi.fn(() => ({ hits: 0, misses: 0, size: 0 })),
      clearCache: vi.fn(),
    })),
  },
}));

const mockWithRetry = vi.fn(async (fn: any) => fn());
const mockWithBulkhead = vi.fn(async (fn: any) => fn());
const mockWithTimeout = vi.fn(async (fn: any) => fn());
const mockCanExecute = vi.fn((key: any) => true);
const mockGetCircuitState = vi.fn((key: any) => "closed");
vi.mock("../resilience.service", () => ({
  resilienceService: {
    withRetry: ((fn: any) => mockWithRetry(fn)) as any,
    withBulkhead: ((fn: any) => mockWithBulkhead(fn)) as any,
    withTimeout: ((fn: any) => mockWithTimeout(fn)) as any,
    canExecute: ((key: any) => mockCanExecute(key)) as any,
    getCircuitState: ((key: any) => mockGetCircuitState(key)) as any,
  },
}));

import { ModelProviderService, modelProviderService } from "../model-provider.service";

describe("ModelProviderService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("singleton", () => {
    it("getInstance returns consistent instance", () => {
      const instance = ModelProviderService.getInstance();
      expect(instance).toBe(modelProviderService);
    });
  });

  describe("registerModel and getModel", () => {
    it("registers and retrieves a model", () => {
      modelProviderService.registerModel({
        id: "test-model-1",
        name: "Test Model",
        role: "general",
        maxContextLength: 4096,
        optimalTemperature: 0.5,
        strengths: ["testing"],
        estimatedVRAM_MB: 1000,
        tokensPerSecond: 100,
      });

      const model = modelProviderService.getModel("test-model-1");
      expect(model).toBeDefined();
      expect(model!.name).toBe("Test Model");
      expect(model!.role).toBe("general");
    });

    it("returns undefined for unknown model", () => {
      expect(modelProviderService.getModel("nonexistent")).toBeUndefined();
    });
  });

  describe("getModelsForRole", () => {
    it("returns planner models", () => {
      const planners = modelProviderService.getModelsForRole("planner");
      expect(planners.length).toBeGreaterThanOrEqual(1);
      expect(planners.every(m => m.role === "planner")).toBe(true);
    });

    it("returns builder models", () => {
      const builders = modelProviderService.getModelsForRole("builder");
      expect(builders.length).toBeGreaterThanOrEqual(1);
      expect(builders.every(m => m.role === "builder")).toBe(true);
    });

    it("returns general models", () => {
      const general = modelProviderService.getModelsForRole("general");
      expect(general.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("selectModel", () => {
    it("selects a preferred model by id", () => {
      const model = modelProviderService.selectModel("plan", "ministral-3-14b");
      expect(model).toBeDefined();
      expect(model!.id).toBe("ministral-3-14b");
    });

    it("selects by policy when no preferred model", () => {
      const model = modelProviderService.selectModel("plan");
      expect(model).toBeDefined();
      expect(model!.role).toBe("planner");
    });

    it("selects builder for build task type", () => {
      const model = modelProviderService.selectModel("build");
      expect(model).toBeDefined();
      expect(model!.role).toBe("builder");
    });

    it("falls back to general for unknown task type", () => {
      const model = modelProviderService.selectModel("unknown-task");
      expect(model).toBeDefined();
    });

    it("ignores invalid preferred model and falls back to policy", () => {
      const model = modelProviderService.selectModel("plan", "nonexistent-id");
      expect(model).toBeDefined();
    });
  });

  describe("getOptimalTemperature", () => {
    it("returns correct temperature for plan", () => {
      expect(modelProviderService.getOptimalTemperature("plan")).toBe(0.2);
    });

    it("returns correct temperature for build", () => {
      expect(modelProviderService.getOptimalTemperature("build")).toBe(0.5);
    });

    it("returns correct temperature for fix", () => {
      expect(modelProviderService.getOptimalTemperature("fix")).toBe(0.3);
    });

    it("returns default 0.7 for unknown task type", () => {
      expect(modelProviderService.getOptimalTemperature("unknown")).toBe(0.7);
    });
  });

  describe("hot swap", () => {
    it("isHotSwapEnabled returns true by default", () => {
      expect(modelProviderService.isHotSwapEnabled()).toBe(true);
    });

    it("setHotSwapEnabled toggles setting", () => {
      modelProviderService.setHotSwapEnabled(false);
      expect(modelProviderService.isHotSwapEnabled()).toBe(false);
      modelProviderService.setHotSwapEnabled(true);
      expect(modelProviderService.isHotSwapEnabled()).toBe(true);
    });

    it("getHotSwapThreshold returns default 0.8", () => {
      expect(modelProviderService.getHotSwapThreshold()).toBe(0.8);
    });

    it("setHotSwapThreshold updates threshold within range", () => {
      modelProviderService.setHotSwapThreshold(0.5);
      expect(modelProviderService.getHotSwapThreshold()).toBe(0.5);
      modelProviderService.setHotSwapThreshold(0.8);
    });

    it("setHotSwapThreshold ignores out-of-range values", () => {
      const before = modelProviderService.getHotSwapThreshold();
      modelProviderService.setHotSwapThreshold(1.5);
      expect(modelProviderService.getHotSwapThreshold()).toBe(before);
      modelProviderService.setHotSwapThreshold(-0.1);
      expect(modelProviderService.getHotSwapThreshold()).toBe(before);
    });

    it("getHotSwapHistory returns array", () => {
      const history = modelProviderService.getHotSwapHistory();
      expect(Array.isArray(history)).toBe(true);
    });
  });

  describe("getMemoryPressure", () => {
    it("returns memory pressure info", () => {
      const pressure = modelProviderService.getMemoryPressure();
      expect(pressure).toHaveProperty("usage");
      expect(pressure).toHaveProperty("threshold");
      expect(pressure).toHaveProperty("isHighPressure");
      expect(typeof pressure.usage).toBe("number");
      expect(typeof pressure.isHighPressure).toBe("boolean");
    });
  });

  describe("executeWithResilience", () => {
    it("executes and returns result", async () => {
      const executor = vi.fn(async () => ({ response: "hello", tokensUsed: 10 }));

      mockWithRetry.mockImplementation(async (fn: () => Promise<unknown>) => fn());
      mockWithBulkhead.mockImplementation(async (fn: () => Promise<unknown>) => fn());
      mockWithTimeout.mockImplementation(async (fn: () => Promise<unknown>) => fn());

      const result = await modelProviderService.executeWithResilience("build", "test prompt", executor);
      expect(result.response).toBe("hello");
      expect(result.tokensUsed).toBe(10);
    });

    it("skips cache when skipCache is true", async () => {
      const executor = vi.fn(async () => ({ response: "fresh", tokensUsed: 5 }));

      mockWithRetry.mockImplementation(async (fn: () => Promise<unknown>) => fn());
      mockWithBulkhead.mockImplementation(async (fn: () => Promise<unknown>) => fn());
      mockWithTimeout.mockImplementation(async (fn: () => Promise<unknown>) => fn());

      const result = await modelProviderService.executeWithResilience("build", "prompt", executor, { skipCache: true });
      expect(result.response).toBe("fresh");
      expect(result.tokensUsed).toBe(5);
    });
  });

  describe("canExecute and getCircuitState", () => {
    it("canExecute delegates to resilience service", () => {
      modelProviderService.canExecute("build");
      expect(mockCanExecute).toHaveBeenCalledWith("llm-build");
    });

    it("getCircuitState delegates to resilience service", () => {
      modelProviderService.getCircuitState("plan");
      expect(mockGetCircuitState).toHaveBeenCalledWith("llm-plan");
    });
  });

  describe("queue management", () => {
    it("incrementQueueCount increases queue count", () => {
      const before = modelProviderService.getResourceStatus().queuedRequests;
      modelProviderService.incrementQueueCount();
      const after = modelProviderService.getResourceStatus().queuedRequests;
      expect(after).toBe(before + 1);
      modelProviderService.decrementQueueCount();
    });

    it("decrementQueueCount decreases queue count but not below 0", () => {
      const status = modelProviderService.getResourceStatus();
      const times = status.queuedRequests + 2;
      for (let i = 0; i < times; i++) {
        modelProviderService.decrementQueueCount();
      }
      expect(modelProviderService.getResourceStatus().queuedRequests).toBe(0);
    });
  });

  describe("getResourceStatus", () => {
    it("returns resource status object", () => {
      const status = modelProviderService.getResourceStatus();
      expect(status).toHaveProperty("gpuMemoryUsedMB");
      expect(status).toHaveProperty("gpuMemoryTotalMB");
      expect(status).toHaveProperty("activeRequests");
      expect(status).toHaveProperty("queuedRequests");
      expect(status).toHaveProperty("estimatedWaitMs");
    });
  });

  describe("cache methods", () => {
    it("getCacheStats returns stats", () => {
      const stats = modelProviderService.getCacheStats();
      expect(stats).toBeDefined();
    });

    it("clearCache does not throw", () => {
      expect(() => modelProviderService.clearCache()).not.toThrow();
    });
  });

  describe("getM4ProRecommendations", () => {
    it("returns hardware and model recommendations", () => {
      const recs = modelProviderService.getM4ProRecommendations();
      expect(recs).toHaveProperty("hardware");
      expect(recs).toHaveProperty("lmStudioSettings");
      expect(recs).toHaveProperty("recommendedModels");
      expect(recs).toHaveProperty("memoryAllocation");
      expect(recs).toHaveProperty("performanceTips");
    });
  });

  describe("destroy", () => {
    it("cleans up without throwing", () => {
      expect(() => modelProviderService.destroy()).not.toThrow();
    });
  });
});
