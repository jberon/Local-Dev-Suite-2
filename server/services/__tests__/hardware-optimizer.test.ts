import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));

import { hardwareOptimizerService } from "../hardware-optimizer.service";

describe("HardwareOptimizerService", () => {
  it("should return a hardware profile", () => {
    const profile = hardwareOptimizerService.getHardwareProfile();
    expect(profile).not.toBeNull();
    expect(profile!.platform).toBeDefined();
    expect(profile!.arch).toBeDefined();
    expect(profile!.cpuCores).toBeGreaterThan(0);
    expect(profile!.totalMemoryGB).toBeGreaterThan(0);
    expect(typeof profile!.recommendedGPULayers).toBe("number");
    expect(typeof profile!.recommendedThreads).toBe("number");
    expect(typeof profile!.recommendedBatchSize).toBe("number");
    expect(typeof profile!.recommendedContextLength).toBe("number");
  });

  it("should return optimization config with default params", () => {
    const config = hardwareOptimizerService.getOptimizationConfig(8);
    expect(config).toBeDefined();
    expect(typeof config.gpuLayers).toBe("number");
    expect(typeof config.threads).toBe("number");
    expect(typeof config.batchSize).toBe("number");
    expect(typeof config.contextLength).toBe("number");
    expect(typeof config.flashAttention).toBe("boolean");
    expect(typeof config.mmap).toBe("boolean");
    expect(config.tensorSplit).toBeInstanceOf(Array);
  });

  it("should return low vram config for very large models", () => {
    const config = hardwareOptimizerService.getOptimizationConfig(9999);
    expect(config.lowVram).toBe(true);
    expect(config.kvCacheType).toBe("q4_0");
  });

  it("should return model load config", () => {
    const loadConfig = hardwareOptimizerService.getModelLoadConfig("/path/to/model.gguf", 8);
    expect(loadConfig.modelPath).toBe("/path/to/model.gguf");
    expect(loadConfig.optimization).toBeDefined();
    expect(typeof loadConfig.estimatedVRAMMB).toBe("number");
    expect(typeof loadConfig.estimatedLoadTimeS).toBe("number");
  });

  it("should check if model can fit", () => {
    const canFit = hardwareOptimizerService.canFitModel(0.1);
    expect(typeof canFit).toBe("boolean");
  });

  it("should return false for canFitModel with huge model", () => {
    const canFit = hardwareOptimizerService.canFitModel(99999);
    expect(canFit).toBe(false);
  });

  it("should return max model size", () => {
    const maxSize = hardwareOptimizerService.getMaxModelSize();
    expect(typeof maxSize).toBe("number");
  });

  it("should format LMStudio config", () => {
    const config = hardwareOptimizerService.formatLMStudioConfig();
    expect(config).toBeDefined();
    expect(typeof config.n_gpu_layers).toBe("number");
    expect(typeof config.n_threads).toBe("number");
    expect(typeof config.n_batch).toBe("number");
    expect(typeof config.n_ctx).toBe("number");
  });

  it("should return performance estimate", () => {
    const estimate = hardwareOptimizerService.getPerformanceEstimate(8, 4096);
    expect(typeof estimate.tokensPerSecond).toBe("number");
    expect(typeof estimate.firstTokenLatencyMs).toBe("number");
    expect(typeof estimate.memoryUsageGB).toBe("number");
    expect(estimate.tokensPerSecond).toBeGreaterThan(0);
  });

  it("should handle destroy gracefully", () => {
    expect(() => hardwareOptimizerService.destroy()).not.toThrow();
  });
});
