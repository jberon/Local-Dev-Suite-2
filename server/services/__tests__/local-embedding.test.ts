import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: any) => fn(),
}));
vi.mock("../../llm-client", () => ({
  getLLMConfig: () => ({ defaultEndpoint: "http://localhost:1234/v1" }),
}));

const mockFetch = vi.fn();
global.fetch = mockFetch;

import { localEmbeddingService } from "../local-embedding.service";

describe("LocalEmbeddingService", () => {
  const service = localEmbeddingService;

  beforeEach(() => {
    service.clearCache();
    mockFetch.mockReset();
    service.configure({ enabled: true, cacheEnabled: true });
  });

  afterEach(() => {
    service.clearCache();
  });

  describe("getInstance", () => {
    it("should return a defined instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("configure", () => {
    it("should update config", () => {
      service.configure({ dimensions: 512 });
      expect(service.isEnabled()).toBe(true);
    });

    it("should allow disabling", () => {
      service.configure({ enabled: false });
      expect(service.isEnabled()).toBe(false);
      service.configure({ enabled: true });
    });
  });

  describe("isEnabled", () => {
    it("should return true by default", () => {
      expect(service.isEnabled()).toBe(true);
    });
  });

  describe("getEmbedding", () => {
    it("should return fallback embedding when disabled", async () => {
      service.configure({ enabled: false });
      const embedding = await service.getEmbedding("hello world");
      expect(embedding).toBeDefined();
      expect(embedding.length).toBeGreaterThan(0);
      service.configure({ enabled: true });
    });

    it("should call API and return embedding", async () => {
      const fakeEmbedding = Array.from({ length: 768 }, () => Math.random());
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: [{ embedding: fakeEmbedding }] }),
      });
      const embedding = await service.getEmbedding("test text");
      expect(embedding).toEqual(fakeEmbedding);
    });

    it("should use cache on second call", async () => {
      const fakeEmbedding = Array.from({ length: 768 }, () => 0.5);
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: [{ embedding: fakeEmbedding }] }),
      });
      await service.getEmbedding("cached text");
      const cached = await service.getEmbedding("cached text");
      expect(cached).toEqual(fakeEmbedding);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it("should fallback on API error", async () => {
      mockFetch.mockRejectedValueOnce(new Error("network error"));
      const embedding = await service.getEmbedding("error text");
      expect(embedding).toBeDefined();
      expect(embedding.length).toBeGreaterThan(0);
    });

    it("should fallback on non-ok response", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
      });
      const embedding = await service.getEmbedding("server error");
      expect(embedding).toBeDefined();
      expect(embedding.length).toBeGreaterThan(0);
    });
  });

  describe("getBatchEmbeddings", () => {
    it("should return fallback embeddings when disabled", async () => {
      service.configure({ enabled: false });
      const embeddings = await service.getBatchEmbeddings(["a", "b"]);
      expect(embeddings.length).toBe(2);
      expect(embeddings[0].length).toBeGreaterThan(0);
      service.configure({ enabled: true });
    });

    it("should batch call API", async () => {
      const fakeEmbeddings = [
        Array.from({ length: 768 }, () => 0.1),
        Array.from({ length: 768 }, () => 0.2),
      ];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: fakeEmbeddings.map((e) => ({ embedding: e })),
        }),
      });
      const results = await service.getBatchEmbeddings(["text1", "text2"]);
      expect(results.length).toBe(2);
    });

    it("should use cache for already-cached texts", async () => {
      const fakeEmbedding = Array.from({ length: 768 }, () => 0.3);
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: [{ embedding: fakeEmbedding }] }),
      });
      await service.getEmbedding("pre-cached");

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: [{ embedding: Array.from({ length: 768 }, () => 0.4) }] }),
      });
      const results = await service.getBatchEmbeddings(["pre-cached", "new-text"]);
      expect(results.length).toBe(2);
      expect(results[0]).toEqual(fakeEmbedding);
    });
  });

  describe("cosineSimilarity", () => {
    it("should return 1 for identical vectors", () => {
      const vec = [1, 0, 0];
      expect(service.cosineSimilarity(vec, vec)).toBeCloseTo(1, 5);
    });

    it("should return 0 for orthogonal vectors", () => {
      expect(service.cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 5);
    });

    it("should return 0 for different length vectors", () => {
      expect(service.cosineSimilarity([1, 2], [1, 2, 3])).toBe(0);
    });

    it("should return 0 for zero vectors", () => {
      expect(service.cosineSimilarity([0, 0], [0, 0])).toBe(0);
    });

    it("should handle negative values", () => {
      const sim = service.cosineSimilarity([1, 0], [-1, 0]);
      expect(sim).toBeCloseTo(-1, 5);
    });
  });

  describe("semanticSearch", () => {
    it("should return search results", async () => {
      service.configure({ enabled: false });
      const result = await service.semanticSearch("query", ["doc1", "doc2", "doc3"], 2);
      expect(result.matches.length).toBeLessThanOrEqual(2);
      expect(result.queryEmbedding).toBeDefined();
      expect(result.searchTimeMs).toBeGreaterThanOrEqual(0);
      service.configure({ enabled: true });
    });

    it("should sort matches by similarity descending", async () => {
      service.configure({ enabled: false });
      const result = await service.semanticSearch("query", ["a", "b", "c"]);
      for (let i = 0; i < result.matches.length - 1; i++) {
        expect(result.matches[i].similarity).toBeGreaterThanOrEqual(result.matches[i + 1].similarity);
      }
      service.configure({ enabled: true });
    });
  });

  describe("findRelevantCode", () => {
    it("should return relevant code files", async () => {
      service.configure({ enabled: false });
      const files = [
        { path: "a.ts", content: "function add() {}" },
        { path: "b.ts", content: "function multiply() {}" },
      ];
      const results = await service.findRelevantCode("add function", files, 1);
      expect(results.length).toBeLessThanOrEqual(1);
      expect(results[0]).toHaveProperty("path");
      expect(results[0]).toHaveProperty("similarity");
      service.configure({ enabled: true });
    });
  });

  describe("getCacheStats", () => {
    it("should return cache stats", () => {
      const stats = service.getCacheStats();
      expect(stats).toHaveProperty("size");
      expect(stats).toHaveProperty("maxSize");
      expect(stats).toHaveProperty("hitRate");
    });
  });

  describe("clearCache", () => {
    it("should clear the cache", async () => {
      service.configure({ enabled: false });
      await service.getEmbedding("something");
      service.clearCache();
      expect(service.getCacheStats().size).toBe(0);
      service.configure({ enabled: true });
    });
  });

  describe("destroy", () => {
    it("should clean up resources", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
