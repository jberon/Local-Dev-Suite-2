import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../db", () => ({ db: null }));

import { LLMCacheService } from "../llm-cache.service";

describe("LLMCacheService", () => {
  let service: LLMCacheService;

  beforeEach(() => {
    vi.clearAllMocks();
    (LLMCacheService as any).instance = undefined;
    service = LLMCacheService.getInstance();
  });

  afterEach(() => {
    service.destroy();
  });

  describe("getInstance", () => {
    it("should return singleton", () => {
      const a = LLMCacheService.getInstance();
      const b = LLMCacheService.getInstance();
      expect(a).toBe(b);
    });
  });

  describe("generateCacheKey", () => {
    it("should produce deterministic keys", () => {
      const k1 = service.generateCacheKey("hello", "sys", 0.5);
      const k2 = service.generateCacheKey("hello", "sys", 0.5);
      expect(k1).toBe(k2);
    });

    it("should produce different keys for different inputs", () => {
      const k1 = service.generateCacheKey("hello");
      const k2 = service.generateCacheKey("world");
      expect(k1).not.toBe(k2);
    });

    it("should normalize prompt case", () => {
      const k1 = service.generateCacheKey("Hello World");
      const k2 = service.generateCacheKey("hello world");
      expect(k1).toBe(k2);
    });

    it("should trim whitespace", () => {
      const k1 = service.generateCacheKey("  hello  ");
      const k2 = service.generateCacheKey("hello");
      expect(k1).toBe(k2);
    });
  });

  describe("get / set", () => {
    it("should return null for cache miss", () => {
      expect(service.get("nonexistent")).toBeNull();
    });

    it("should return cached response on hit", () => {
      service.set("prompt1", "response1", 100);
      expect(service.get("prompt1")).toBe("response1");
    });

    it("should respect custom system prompt and temperature", () => {
      service.set("p", "r1", 50, "sys1", 0.5);
      service.set("p", "r2", 50, "sys2", 0.5);
      expect(service.get("p", "sys1", 0.5)).toBe("r1");
      expect(service.get("p", "sys2", 0.5)).toBe("r2");
    });

    it("should return null for expired entries", () => {
      service.set("expired", "old", 100, undefined, undefined, 1);

      vi.useFakeTimers();
      vi.advanceTimersByTime(10);
      expect(service.get("expired")).toBeNull();
      vi.useRealTimers();
    });
  });

  describe("getStats", () => {
    it("should track hits and misses", () => {
      service.set("q", "a", 10);
      service.get("q");
      service.get("missing");

      const stats = service.getStats();
      expect(stats.hits).toBe(1);
      expect(stats.misses).toBe(1);
      expect(stats.hitRate).toBe(0.5);
      expect(stats.cacheSize).toBe(1);
    });

    it("should return 0 hit rate when no requests", () => {
      const stats = service.getStats();
      expect(stats.hitRate).toBe(0);
    });
  });

  describe("clearCache", () => {
    it("should clear all cache entries and reset stats", () => {
      service.set("a", "b", 10);
      service.get("a");
      service.clearCache();

      const stats = service.getStats();
      expect(stats.cacheSize).toBe(0);
      expect(stats.hits).toBe(0);
      expect(stats.misses).toBe(0);
    });
  });

  describe("getCacheEntries", () => {
    it("should list all cache entries", () => {
      service.set("x", "y", 50);
      service.set("a", "b", 30);

      const entries = service.getCacheEntries();
      expect(entries.length).toBe(2);
      expect(entries[0]).toHaveProperty("key");
      expect(entries[0]).toHaveProperty("tokensUsed");
      expect(entries[0]).toHaveProperty("hits");
    });
  });

  describe("deduplicate", () => {
    it("should execute and return result for first call", async () => {
      const result = await service.deduplicate("key1", async () => "result1");
      expect(result).toBe("result1");
    });

    it("should propagate errors", async () => {
      await expect(
        service.deduplicate("err-key", async () => { throw new Error("fail"); })
      ).rejects.toThrow("fail");
    });
  });

  describe("destroy", () => {
    it("should clean up all state", () => {
      service.set("a", "b", 10);
      service.destroy();
      const stats = service.getStats();
      expect(stats.cacheSize).toBe(0);
    });
  });
});
