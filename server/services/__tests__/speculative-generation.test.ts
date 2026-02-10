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
    checkout: vi.fn().mockResolvedValue(null),
    checkoutImmediate: vi.fn().mockReturnValue(null),
    releaseSlot: vi.fn(),
  },
}));

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

import { speculativeGenerationService } from "../speculative-generation.service";

describe("SpeculativeGenerationService", () => {
  const svc = speculativeGenerationService;

  beforeEach(() => {
    vi.clearAllMocks();
    svc.configure({
      enabled: false,
      candidateCount: 3,
      qualityThreshold: 50,
      diversityMode: "temperature",
      temperatureRange: [0.3, 0.9],
      timeoutMs: 120000,
      autoSelectBest: true,
    });
  });

  describe("configure / getConfig", () => {
    it("should return default config", () => {
      const config = svc.getConfig();
      expect(config.candidateCount).toBe(3);
      expect(config.enabled).toBe(false);
    });

    it("should clamp candidateCount to [2, 5]", () => {
      svc.configure({ candidateCount: 1 });
      expect(svc.getConfig().candidateCount).toBe(2);
      svc.configure({ candidateCount: 10 });
      expect(svc.getConfig().candidateCount).toBe(5);
    });

    it("should clamp qualityThreshold to [0, 100]", () => {
      svc.configure({ qualityThreshold: -10 });
      expect(svc.getConfig().qualityThreshold).toBe(0);
      svc.configure({ qualityThreshold: 200 });
      expect(svc.getConfig().qualityThreshold).toBe(100);
    });
  });

  describe("generate", () => {
    it("should generate candidates using direct fetch", async () => {
      svc.configure({ enabled: true, candidateCount: 2 });
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: "const x = 1;\nfunction hello() {\n  return x;\n}\nexport default hello;" } }],
          usage: { total_tokens: 100 },
        }),
      });

      const result = await svc.generate("Write a function");
      expect(result.candidates.length).toBe(2);
      expect(result.id).toBeDefined();
      expect(typeof result.totalDurationMs).toBe("number");
      expect(typeof result.diversityScore).toBe("number");
    });

    it("should handle fetch failures gracefully", async () => {
      svc.configure({ enabled: true, candidateCount: 2 });
      mockFetch.mockResolvedValue({ ok: false, status: 500 });

      const result = await svc.generate("Write code");
      expect(result.candidates.length).toBe(2);
      result.candidates.forEach(c => {
        expect(c.generatedCode).toBe("");
      });
    });

    it("should select best candidate when autoSelectBest is true", async () => {
      svc.configure({ enabled: true, candidateCount: 2, qualityThreshold: 0, autoSelectBest: true });
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: "const foo = 'bar';\nfunction test() {\n  return foo;\n}\nexport { test };" } }],
          usage: { total_tokens: 50 },
        }),
      });

      const result = await svc.generate("Write code");
      expect(result.selectedCandidate).not.toBeNull();
      expect(result.selectedCandidate!.selected).toBe(true);
    });

    it("should not select if best is below quality threshold", async () => {
      svc.configure({ enabled: true, candidateCount: 2, qualityThreshold: 100, autoSelectBest: true });
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: "" } }],
          usage: { total_tokens: 0 },
        }),
      });

      const result = await svc.generate("Write code");
      expect(result.selectedCandidate).toBeNull();
    });

    it("should use context when provided", async () => {
      svc.configure({ enabled: true, candidateCount: 2 });
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: "const x = 1;" } }],
          usage: { total_tokens: 10 },
        }),
      });

      const result = await svc.generate("Write code", "existing code context");
      expect(result.candidates.length).toBe(2);
    });
  });

  describe("selectCandidate", () => {
    it("should return null for nonexistent session", () => {
      expect(svc.selectCandidate("bad-session", "bad-candidate")).toBeNull();
    });
  });

  describe("getSession", () => {
    it("should return null for nonexistent session", () => {
      expect(svc.getSession("bad-session")).toBeNull();
    });
  });

  describe("getRecentSessions", () => {
    it("should return an array", () => {
      const sessions = svc.getRecentSessions();
      expect(sessions).toBeInstanceOf(Array);
    });
  });

  describe("getStats", () => {
    it("should return stats object", () => {
      const stats = svc.getStats();
      expect(typeof stats.totalSessions).toBe("number");
      expect(typeof stats.avgCandidateCount).toBe("number");
    });
  });

  describe("diversity modes", () => {
    it("should use model diversity mode", async () => {
      svc.configure({ enabled: true, candidateCount: 3, diversityMode: "model" });
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: "code here" } }],
          usage: { total_tokens: 10 },
        }),
      });
      const result = await svc.generate("Write code");
      expect(result.candidates.length).toBe(3);
    });

    it("should use prompt diversity mode", async () => {
      svc.configure({ enabled: true, candidateCount: 2, diversityMode: "prompt" });
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: "code here" } }],
          usage: { total_tokens: 10 },
        }),
      });
      const result = await svc.generate("Write code");
      expect(result.candidates.length).toBe(2);
    });
  });
});
