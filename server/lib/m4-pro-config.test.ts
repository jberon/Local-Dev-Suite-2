import { describe, it, expect } from "vitest";
import {
  detectedHardware,
  M4_PRO_OPTIMIZED,
  getOptimalConfig,
  getRecommendedModels,
  matchLoadedModels,
  MODEL_CATALOG,
  APPLE_SILICON_CHIPS,
  detectedChip,
  type M4ProConfig,
} from "./m4-pro-config";

describe("detectedHardware", () => {
  it("has required properties", () => {
    expect(detectedHardware).toHaveProperty("totalMemoryGB");
    expect(detectedHardware).toHaveProperty("cpuCores");
    expect(detectedHardware).toHaveProperty("platform");
    expect(detectedHardware).toHaveProperty("arch");
    expect(detectedHardware).toHaveProperty("isAppleSilicon");
    expect(detectedHardware).toHaveProperty("freeMemoryGB");
    expect(detectedHardware).toHaveProperty("cpuModel");
  });

  it("returns numeric values for memory and cores", () => {
    expect(typeof detectedHardware.totalMemoryGB).toBe("number");
    expect(typeof detectedHardware.cpuCores).toBe("number");
    expect(detectedHardware.cpuCores).toBeGreaterThan(0);
  });

  it("returns string values for platform and arch", () => {
    expect(typeof detectedHardware.platform).toBe("string");
    expect(typeof detectedHardware.arch).toBe("string");
  });

  it("isAppleSilicon is boolean", () => {
    expect(typeof detectedHardware.isAppleSilicon).toBe("boolean");
  });
});

describe("APPLE_SILICON_CHIPS", () => {
  it("has profiles for M1 through M4 variants", () => {
    expect(APPLE_SILICON_CHIPS["m1"]).toBeDefined();
    expect(APPLE_SILICON_CHIPS["m1-pro"]).toBeDefined();
    expect(APPLE_SILICON_CHIPS["m2"]).toBeDefined();
    expect(APPLE_SILICON_CHIPS["m3"]).toBeDefined();
    expect(APPLE_SILICON_CHIPS["m4"]).toBeDefined();
    expect(APPLE_SILICON_CHIPS["m4-pro"]).toBeDefined();
    expect(APPLE_SILICON_CHIPS["m4-max"]).toBeDefined();
  });

  it("has correct GPU core counts per chip", () => {
    expect(APPLE_SILICON_CHIPS["m1"].gpuCores).toBe(8);
    expect(APPLE_SILICON_CHIPS["m1-pro"].gpuCores).toBe(16);
    expect(APPLE_SILICON_CHIPS["m2-max"].gpuCores).toBe(38);
    expect(APPLE_SILICON_CHIPS["m4-pro"].gpuCores).toBe(20);
    expect(APPLE_SILICON_CHIPS["m4-max"].gpuCores).toBe(40);
  });

  it("each chip has required properties", () => {
    for (const [, chip] of Object.entries(APPLE_SILICON_CHIPS)) {
      expect(chip.chip).toBeDefined();
      expect(chip.gpuCores).toBeGreaterThan(0);
      expect(chip.neuralEngineCores).toBeGreaterThan(0);
      expect(chip.memoryBandwidthGBps).toBeGreaterThan(0);
      expect(chip.maxUnifiedMemoryGB).toBeGreaterThan(0);
    }
  });
});

describe("MODEL_CATALOG", () => {
  it("has multiple model entries", () => {
    expect(MODEL_CATALOG.length).toBeGreaterThan(5);
  });

  it("each model has required fields", () => {
    for (const model of MODEL_CATALOG) {
      expect(model.id).toBeDefined();
      expect(model.name).toBeDefined();
      expect(["planner", "builder", "both"]).toContain(model.role);
      expect(model.memoryGB).toBeGreaterThan(0);
      expect(model.strengths.length).toBeGreaterThan(0);
      expect(model.lmStudioSearchTerm).toBeDefined();
    }
  });

  it("includes popular LM Studio models", () => {
    const ids = MODEL_CATALOG.map(m => m.id);
    expect(ids).toContain("qwen2.5-coder-32b");
    expect(ids).toContain("qwen2.5-coder-14b");
    expect(ids).toContain("qwen2.5-coder-7b");
    expect(ids).toContain("llama-3.1-8b");
  });
});

describe("M4_PRO_OPTIMIZED", () => {
  it("has memory config", () => {
    expect(M4_PRO_OPTIMIZED.memory).toBeDefined();
    expect(M4_PRO_OPTIMIZED.memory.maxModelSizeMB).toBe(24576);
    expect(M4_PRO_OPTIMIZED.memory.contextReservedMB).toBe(8192);
    expect(M4_PRO_OPTIMIZED.memory.systemReservedMB).toBe(4096);
  });

  it("has lmStudio config", () => {
    expect(M4_PRO_OPTIMIZED.lmStudio).toBeDefined();
    expect(M4_PRO_OPTIMIZED.lmStudio.gpuLayers).toBe(-1);
    expect(M4_PRO_OPTIMIZED.lmStudio.contextLength).toBe(32768);
    expect(M4_PRO_OPTIMIZED.lmStudio.flashAttention).toBe(true);
  });

  it("has hardware config with chipName", () => {
    expect(M4_PRO_OPTIMIZED.hardware).toBeDefined();
    expect(M4_PRO_OPTIMIZED.hardware.cpuCores).toBe(detectedHardware.cpuCores);
    expect(M4_PRO_OPTIMIZED.hardware.chipName).toBeDefined();
  });

  it("has recommended models", () => {
    expect(M4_PRO_OPTIMIZED.recommended.plannerModel).toBeDefined();
    expect(M4_PRO_OPTIMIZED.recommended.builderModel).toBeDefined();
  });

  it("has connection config", () => {
    expect(M4_PRO_OPTIMIZED.connection.maxQueueSize).toBe(20);
    expect(M4_PRO_OPTIMIZED.connection.maxConcurrentRequests).toBe(1);
  });

  it("has circuitBreaker config", () => {
    expect(M4_PRO_OPTIMIZED.circuitBreaker.failureThreshold).toBeDefined();
    expect(M4_PRO_OPTIMIZED.circuitBreaker.successThreshold).toBeDefined();
  });

  it("has performance config", () => {
    expect(M4_PRO_OPTIMIZED.performance.enableParallelGeneration).toBe(true);
    expect(M4_PRO_OPTIMIZED.performance.enableCaching).toBe(true);
  });

  it("has concurrency config", () => {
    expect(M4_PRO_OPTIMIZED.concurrency.maxConcurrentBuilds).toBe(1);
    expect(M4_PRO_OPTIMIZED.concurrency.taskQueueStrategy).toBe("priority");
  });
});

describe("getRecommendedModels", () => {
  it("returns planner and builder recommendations", () => {
    const result = getRecommendedModels(32);
    expect(result.planner).toBeDefined();
    expect(result.builder).toBeDefined();
    expect(result.planner.role === "planner" || result.planner.role === "both").toBe(true);
    expect(result.builder.role === "builder" || result.builder.role === "both").toBe(true);
  });

  it("returns smaller models for low memory", () => {
    const lowMem = getRecommendedModels(8);
    const highMem = getRecommendedModels(64);
    expect(lowMem.builder.memoryGB).toBeLessThanOrEqual(highMem.builder.memoryGB);
  });

  it("returns alternatives", () => {
    const result = getRecommendedModels(32);
    expect(Array.isArray(result.alternatives)).toBe(true);
  });

  it("models fit within available memory", () => {
    const result = getRecommendedModels(16);
    const usable = Math.floor(16 * 0.85);
    expect(result.planner.memoryGB).toBeLessThanOrEqual(usable);
    expect(result.builder.memoryGB).toBeLessThanOrEqual(usable);
  });
});

describe("matchLoadedModels", () => {
  it("matches qwen2.5-coder model IDs", () => {
    const result = matchLoadedModels(["qwen2.5-coder-32b-instruct"]);
    expect(result.builderMatch).not.toBeNull();
    expect(result.builderMatch!.model.id).toBe("qwen2.5-coder-32b");
  });

  it("matches llama model IDs", () => {
    const result = matchLoadedModels(["meta-llama-3.1-8b-instruct"]);
    expect(result.plannerMatch).not.toBeNull();
  });

  it("returns null for unrecognized models", () => {
    const result = matchLoadedModels(["totally-unknown-model-xyz"]);
    expect(result.plannerMatch).toBeNull();
    expect(result.builderMatch).toBeNull();
    expect(result.allMatches).toHaveLength(0);
  });

  it("handles empty input", () => {
    const result = matchLoadedModels([]);
    expect(result.plannerMatch).toBeNull();
    expect(result.builderMatch).toBeNull();
    expect(result.allMatches).toHaveLength(0);
  });

  it("handles multiple loaded models", () => {
    const result = matchLoadedModels([
      "qwen2.5-coder-14b-instruct",
      "meta-llama-3.1-8b-instruct",
    ]);
    expect(result.allMatches.length).toBeGreaterThan(0);
  });
});

describe("getOptimalConfig", () => {
  it("returns high-end config for 48+ GB", () => {
    const config = getOptimalConfig(64);
    expect(config.memory.totalAvailableMB).toBe(49152);
    expect(config.memory.llmPoolSizeMB).toBe(36864);
    expect(config.lmStudio.contextLength).toBe(65536);
    expect(config.recommended.builderContextLength).toBe(65536);
  });

  it("returns config for 36-47 GB", () => {
    const config = getOptimalConfig(36);
    expect(config.recommended.plannerModel).toBeDefined();
    expect(config.recommended.builderModel).toBeDefined();
    expect(config.recommended.plannerContextLength).toBe(32768);
  });

  it("returns medium config for 24-35 GB", () => {
    const config = getOptimalConfig(24);
    expect(config.lmStudio.contextLength).toBe(16384);
    expect(config.recommended.builderContextLength).toBe(16384);
  });

  it("returns smaller config for 16-23 GB", () => {
    const config = getOptimalConfig(16);
    expect(config.recommended.plannerTemperature).toBe(0.3);
    expect(config.lmStudio.batchSize).toBe(512);
  });

  it("returns minimal config for <16 GB", () => {
    const config = getOptimalConfig(8);
    expect(config.lmStudio.contextLength).toBe(8192);
    expect(config.lmStudio.batchSize).toBe(256);
    expect(config.recommended.builderContextLength).toBe(8192);
  });

  it("uses detected hardware when no argument provided", () => {
    const config = getOptimalConfig();
    expect(config).toBeDefined();
    expect(config.memory).toBeDefined();
  });

  it("boundary: exactly 48 GB returns high-end", () => {
    const config = getOptimalConfig(48);
    expect(config.memory.totalAvailableMB).toBe(49152);
  });

  it("boundary: exactly 16 GB returns 16GB tier", () => {
    const config = getOptimalConfig(16);
    expect(config.recommended.plannerTemperature).toBe(0.3);
  });
});
