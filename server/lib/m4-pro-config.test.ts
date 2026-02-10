import { describe, it, expect } from "vitest";
import {
  detectedHardware,
  M4_PRO_OPTIMIZED,
  getOptimalConfig,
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

  it("has hardware config", () => {
    expect(M4_PRO_OPTIMIZED.hardware).toBeDefined();
    expect(M4_PRO_OPTIMIZED.hardware.cpuCores).toBe(detectedHardware.cpuCores);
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

describe("getOptimalConfig", () => {
  it("returns high-end config for 48+ GB", () => {
    const config = getOptimalConfig(64);
    expect(config.memory.totalAvailableMB).toBe(49152);
    expect(config.memory.llmPoolSizeMB).toBe(36864);
    expect(config.lmStudio.contextLength).toBe(65536);
    expect(config.recommended.builderContextLength).toBe(65536);
  });

  it("returns default config for 36-47 GB", () => {
    const config = getOptimalConfig(36);
    expect(config).toBe(M4_PRO_OPTIMIZED);
  });

  it("returns medium config for 24-35 GB", () => {
    const config = getOptimalConfig(24);
    expect(config.recommended.builderModel).toBe("Qwen2.5 Coder 14B");
    expect(config.lmStudio.contextLength).toBe(16384);
    expect(config.recommended.builderContextLength).toBe(16384);
  });

  it("returns smaller config for 16-23 GB", () => {
    const config = getOptimalConfig(16);
    expect(config.recommended.plannerModel).toBe("Qwen2.5 Coder 7B");
    expect(config.recommended.builderModel).toBe("Qwen2.5 Coder 14B");
    expect(config.recommended.plannerMemoryGB).toBe(6);
    expect(config.lmStudio.batchSize).toBe(512);
  });

  it("returns minimal config for <16 GB", () => {
    const config = getOptimalConfig(8);
    expect(config.recommended.plannerModel).toBe("Qwen2.5 Coder 7B");
    expect(config.recommended.builderModel).toBe("Qwen2.5 Coder 7B");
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

  it("boundary: exactly 36 GB returns default", () => {
    const config = getOptimalConfig(36);
    expect(config).toBe(M4_PRO_OPTIMIZED);
  });

  it("boundary: exactly 16 GB returns 16GB tier", () => {
    const config = getOptimalConfig(16);
    expect(config.recommended.builderMemoryGB).toBe(10);
  });
});
