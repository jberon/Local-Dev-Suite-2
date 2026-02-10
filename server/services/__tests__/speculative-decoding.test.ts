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
vi.mock("../../llm-client", () => ({
  generateCompletion: vi.fn().mockResolvedValue("generated content here"),
  streamCompletion: vi.fn().mockResolvedValue("streamed content"),
  createLLMClient: vi.fn(),
  getLLMConfig: vi.fn(() => ({
    defaultEndpoint: "http://localhost:1234/v1",
    apiKey: "test",
  })),
}));
vi.mock("../local-model-optimizer.service", () => ({
  localModelOptimizerService: {
    detectModelFamily: vi.fn((model: string) => {
      if (model.includes("qwen")) return "qwen";
      if (model.includes("llama")) return "llama";
      return "unknown";
    }),
  },
  ModelFamily: {},
}));

import { speculativeDecodingService } from "../speculative-decoding.service";
import { generateCompletion, streamCompletion } from "../../llm-client";

const mockGenerateCompletion = generateCompletion as ReturnType<typeof vi.fn>;
const mockStreamCompletion = streamCompletion as ReturnType<typeof vi.fn>;

describe("SpeculativeDecodingService", () => {
  const svc = speculativeDecodingService;

  beforeEach(() => {
    vi.clearAllMocks();
    svc.configure({
      draftModel: "",
      primaryModel: "",
      verificationThreshold: 0.85,
      maxDraftTokens: 256,
      enabled: false,
    });
  });

  describe("configure / getConfig / isEnabled", () => {
    it("should return config", () => {
      const config = svc.getConfig();
      expect(config.enabled).toBe(false);
      expect(config.verificationThreshold).toBe(0.85);
    });

    it("should update config", () => {
      svc.configure({ enabled: true, draftModel: "small", primaryModel: "large" });
      expect(svc.isEnabled()).toBe(true);
      expect(svc.getConfig().draftModel).toBe("small");
    });

    it("should not be enabled if models are empty", () => {
      svc.configure({ enabled: true, draftModel: "", primaryModel: "" });
      expect(svc.isEnabled()).toBe(false);
    });
  });

  describe("getModelPairs", () => {
    it("should return initialized model pairs", () => {
      const pairs = svc.getModelPairs();
      expect(pairs.size).toBeGreaterThan(0);
      expect(pairs.has("qwen-fast-quality")).toBe(true);
    });
  });

  describe("selectOptimalPair", () => {
    it("should select pair matching model family", () => {
      const pair = svc.selectOptimalPair("qwen2.5-coder-32b");
      expect(pair).not.toBeNull();
      expect(pair!.primary.family).toBe("qwen");
    });

    it("should fallback to cross-family pair for unknown model", () => {
      const pair = svc.selectOptimalPair("some-unknown-model");
      expect(pair).not.toBeNull();
    });
  });

  describe("generateWithSpeculativeDecoding", () => {
    it("should fallback when not enabled", async () => {
      svc.configure({ enabled: false, primaryModel: "test-model" });
      const result = await svc.generateWithSpeculativeDecoding(
        "system", "user", "coding"
      );
      expect(result.usedSpeculative).toBe(false);
      expect(result.speedup).toBe(1.0);
      expect(result.content).toBeDefined();
    });

    it("should use speculative decoding when enabled", async () => {
      svc.configure({
        enabled: true,
        draftModel: "small-model",
        primaryModel: "large-model",
        maxDraftTokens: 100,
      });

      mockGenerateCompletion
        .mockResolvedValueOnce("function hello() {\n  return 'world';\n}")
        .mockResolvedValueOnce("function hello() {\n  return 'world';\n}");

      const result = await svc.generateWithSpeculativeDecoding(
        "system", "user", "coding"
      );
      expect(result.usedSpeculative).toBe(true);
      expect(result.content).toBeDefined();
      expect(typeof result.draftTimeMs).toBe("number");
      expect(typeof result.verifyTimeMs).toBe("number");
    });

    it("should fallback on draft generation error", async () => {
      svc.configure({
        enabled: true,
        draftModel: "small-model",
        primaryModel: "large-model",
      });

      mockGenerateCompletion
        .mockRejectedValueOnce(new Error("Draft failed"))
        .mockResolvedValueOnce("fallback content");

      const result = await svc.generateWithSpeculativeDecoding(
        "system", "user", "coding"
      );
      expect(result.usedSpeculative).toBe(false);
    });

    it("should use draft on verification failure", async () => {
      svc.configure({
        enabled: true,
        draftModel: "small",
        primaryModel: "large",
      });

      mockGenerateCompletion
        .mockResolvedValueOnce("draft content here")
        .mockRejectedValueOnce(new Error("Verify failed"));

      const result = await svc.generateWithSpeculativeDecoding(
        "system", "user", "general"
      );
      expect(result.usedSpeculative).toBe(true);
      expect(result.content).toBe("draft content here");
    });

    it("should call onProgress callback", async () => {
      svc.configure({
        enabled: true,
        draftModel: "small",
        primaryModel: "large",
      });
      mockGenerateCompletion.mockResolvedValue("output");

      const progressCalls: string[] = [];
      await svc.generateWithSpeculativeDecoding(
        "system", "user", "coding",
        { onProgress: (p) => progressCalls.push(p.stage) }
      );
      expect(progressCalls).toContain("draft");
    });
  });

  describe("shouldUseSpeculative", () => {
    it("should return false when disabled", () => {
      expect(svc.shouldUseSpeculative("coding", 500)).toBe(false);
    });

    it("should return false for small token count", () => {
      svc.configure({ enabled: true, draftModel: "a", primaryModel: "b" });
      expect(svc.shouldUseSpeculative("coding", 50)).toBe(false);
    });

    it("should return false for non-beneficial task types", () => {
      svc.configure({ enabled: true, draftModel: "a", primaryModel: "b" });
      expect(svc.shouldUseSpeculative("planning", 500)).toBe(false);
      expect(svc.shouldUseSpeculative("review", 500)).toBe(false);
    });

    it("should return true for beneficial task types with enough tokens", () => {
      svc.configure({ enabled: true, draftModel: "a", primaryModel: "b" });
      expect(svc.shouldUseSpeculative("coding", 500)).toBe(true);
      expect(svc.shouldUseSpeculative("general", 500)).toBe(true);
    });
  });

  describe("registerModelPair", () => {
    it("should register a new model pair", () => {
      svc.registerModelPair("custom-pair", {
        draft: { model: "fast-model", endpoint: "http://localhost:1234/v1", family: "qwen", speedFactor: 3.0 },
        primary: { model: "big-model", endpoint: "http://localhost:1234/v1", family: "qwen" },
      });
      const pairs = svc.getModelPairs();
      expect(pairs.has("custom-pair")).toBe(true);
    });
  });

  describe("getPerformanceStats", () => {
    it("should return performance stats map", () => {
      const stats = svc.getPerformanceStats();
      expect(stats).toBeInstanceOf(Map);
    });
  });

  it("should handle destroy gracefully", () => {
    expect(() => svc.destroy()).not.toThrow();
  });
});
