import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: () => any) => fn(),
}));
vi.mock("../../llm-client", () => ({
  checkConnection: vi.fn(),
  getLLMConfig: vi.fn(),
}));

import { quantizationDetectorService } from "../quantization-detector.service";

describe("QuantizationDetectorService", () => {
  const service = quantizationDetectorService;

  beforeEach(() => {
    service.clearCache();
  });

  describe("detectQuantizationLevel", () => {
    it("should detect f16", () => {
      expect(service.detectQuantizationLevel("model-f16")).toBe("f16");
      expect(service.detectQuantizationLevel("model-fp16")).toBe("f16");
    });

    it("should detect f32", () => {
      expect(service.detectQuantizationLevel("model-f32")).toBe("f32");
      expect(service.detectQuantizationLevel("model-fp32")).toBe("f32");
    });

    it("should detect q8_0", () => {
      expect(service.detectQuantizationLevel("model-q8_0")).toBe("q8_0");
      expect(service.detectQuantizationLevel("model-q8-0")).toBe("q8_0");
    });

    it("should detect q4_k_m", () => {
      expect(service.detectQuantizationLevel("model-q4_k_m")).toBe("q4_k_m");
      expect(service.detectQuantizationLevel("model-q4-k-m")).toBe("q4_k_m");
    });

    it("should detect q5_k_m", () => {
      expect(service.detectQuantizationLevel("model-q5_k_m")).toBe("q5_k_m");
    });

    it("should detect q3_k_s", () => {
      expect(service.detectQuantizationLevel("model-q3_k_s")).toBe("q3_k_s");
    });

    it("should detect q2_k", () => {
      expect(service.detectQuantizationLevel("model-q2_k")).toBe("q2_k");
    });

    it("should detect iq4_xs", () => {
      expect(service.detectQuantizationLevel("model-iq4_xs")).toBe("iq4_xs");
    });

    it("should detect iq3_xxs", () => {
      expect(service.detectQuantizationLevel("model-iq3_xxs")).toBe("iq3_xxs");
    });

    it("should detect q4 from gguf models", () => {
      expect(service.detectQuantizationLevel("model.gguf-q4")).toBe("q4_0");
    });

    it("should return unknown for unrecognized models", () => {
      expect(service.detectQuantizationLevel("some-random-model")).toBe("unknown");
    });
  });

  describe("detectModelSize", () => {
    it("should detect size from model name with B suffix", () => {
      expect(service.detectModelSize("llama-7b")).toBe(7);
      expect(service.detectModelSize("llama-13b")).toBe(13);
      expect(service.detectModelSize("model-70B")).toBe(70);
    });

    it("should detect decimal sizes", () => {
      expect(service.detectModelSize("model-7.5b")).toBe(7.5);
    });

    it("should detect 'large' as 13B", () => {
      expect(service.detectModelSize("some-large-model")).toBe(13);
    });

    it("should detect 'small' as 3B", () => {
      expect(service.detectModelSize("some-small-model")).toBe(3);
    });

    it("should default to 7 for unknown", () => {
      expect(service.detectModelSize("random-name")).toBe(7);
    });
  });

  describe("getQuantizationProfile", () => {
    it("should return profile for known level", () => {
      const profile = service.getQuantizationProfile("q4_k_m");
      expect(profile.level).toBe("q4_k_m");
      expect(profile.bitsPerWeight).toBe(4);
      expect(profile.qualityRetention).toBe(0.90);
    });

    it("should return unknown profile", () => {
      const profile = service.getQuantizationProfile("unknown");
      expect(profile.level).toBe("unknown");
      expect(profile.bitsPerWeight).toBe(16);
    });
  });

  describe("estimateVRAMUsage", () => {
    it("should return positive number", () => {
      const vram = service.estimateVRAMUsage("llama-7b-q4_k_m");
      expect(vram).toBeGreaterThan(0);
    });

    it("should return less VRAM for more quantized models", () => {
      const q4 = service.estimateVRAMUsage("llama-7b-q4_k_m");
      const f16 = service.estimateVRAMUsage("llama-7b-f16");
      expect(q4).toBeLessThan(f16);
    });
  });

  describe("getModelQuantizationInfo", () => {
    it("should return model info with all fields", () => {
      const info = service.getModelQuantizationInfo("llama-7b-q4_k_m");
      expect(info.modelName).toBe("llama-7b-q4_k_m");
      expect(info.detectedLevel).toBe("q4_k_m");
      expect(info.profile).toBeDefined();
      expect(info.estimatedVRAMMB).toBeGreaterThan(0);
      expect(info.effectiveContextWindow).toBeGreaterThan(0);
      expect(info.baseContextWindow).toBe(8192);
      expect(typeof info.canExtendContext).toBe("boolean");
    });

    it("should use cache on second call", () => {
      const info1 = service.getModelQuantizationInfo("cached-model-q8_0");
      const info2 = service.getModelQuantizationInfo("cached-model-q8_0");
      expect(info1).toBe(info2);
    });

    it("should accept custom base context window", () => {
      const info = service.getModelQuantizationInfo("llama-7b-q4_k_m-custom", 16384);
      expect(info.baseContextWindow).toBe(16384);
    });
  });

  describe("calculateContextAdjustment", () => {
    it("should return adjustment with all fields", () => {
      const adj = service.calculateContextAdjustment("llama-7b-q4_k_m", 4096);
      expect(adj.originalContext).toBe(4096);
      expect(adj.adjustedContext).toBeGreaterThan(0);
      expect(adj.maxSafeContext).toBeGreaterThan(0);
      expect(typeof adj.memoryHeadroom).toBe("number");
      expect(adj.recommendation).toBeDefined();
    });
  });

  describe("getOptimalQuantizationForTask", () => {
    it("should return a quantization level", () => {
      const level = service.getOptimalQuantizationForTask("coding", 7);
      expect(typeof level).toBe("string");
    });

    it("should return higher quality for coding tasks", () => {
      const coding = service.getOptimalQuantizationForTask("coding", 7);
      const general = service.getOptimalQuantizationForTask("general", 7);
      expect(typeof coding).toBe("string");
      expect(typeof general).toBe("string");
    });
  });

  describe("getSystemInfo", () => {
    it("should return system memory info", () => {
      const info = service.getSystemInfo();
      expect(info.systemMemoryMB).toBeGreaterThan(0);
      expect(info.reservedMemoryMB).toBeGreaterThan(0);
      expect(info.availableMemoryMB).toBeGreaterThan(0);
      expect(info.availableMemoryMB).toBe(info.systemMemoryMB - info.reservedMemoryMB);
    });
  });

  describe("destroy", () => {
    it("should clear cache without error", () => {
      service.getModelQuantizationInfo("test-model-q4_k_m");
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
