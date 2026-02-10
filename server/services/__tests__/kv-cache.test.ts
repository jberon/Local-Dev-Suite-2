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

import { kvCacheService } from "../kv-cache.service";

describe("KVCacheService", () => {
  const service = kvCacheService;

  beforeEach(() => {
    service.clearAll();
    service.configure({
      enabled: true,
      maxEntries: 100,
      maxTokensPerEntry: 8192,
      maxTotalTokens: 500000,
    });
  });

  afterEach(() => {
    service.clearAll();
  });

  describe("getInstance", () => {
    it("should return a defined instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("configure", () => {
    it("should update configuration", () => {
      service.configure({ maxEntries: 200 });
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

  describe("storeContext", () => {
    it("should store context and return cache key", () => {
      const key = service.storeContext(
        "proj1",
        "You are a helpful assistant",
        [{ role: "user", content: "Hello" }],
        "gpt-4",
        "chat"
      );
      expect(key).toBeDefined();
      expect(key.length).toBeGreaterThan(0);
    });

    it("should return empty string when disabled", () => {
      service.configure({ enabled: false });
      const key = service.storeContext(
        "proj1",
        "prompt",
        [{ role: "user", content: "hi" }],
        "gpt-4",
        "chat"
      );
      expect(key).toBe("");
      service.configure({ enabled: true });
    });

    it("should reject oversized contexts", () => {
      service.configure({ maxTokensPerEntry: 5 });
      const key = service.storeContext(
        "proj1",
        "x".repeat(10000),
        [{ role: "user", content: "x".repeat(10000) }],
        "gpt-4",
        "chat"
      );
      expect(key).toBe("");
    });
  });

  describe("findCacheHit", () => {
    it("should find exact cache hit", () => {
      const messages = [{ role: "user", content: "Hello world" }];
      const key = service.storeContext("proj1", "system prompt", messages, "gpt-4", "chat");
      expect(key.length).toBeGreaterThan(0);
      const entries = service.getProjectEntries("proj1");
      expect(entries.length).toBe(1);
      const result = service.findCacheHit("proj1", "system prompt", messages, "gpt-4");
      expect(result.hit).toBe(true);
      expect(result.entry).toBeDefined();
      expect(result.reusableTokens).toBeGreaterThan(0);
    });

    it("should return miss for non-existent context", () => {
      const result = service.findCacheHit(
        "proj1",
        "prompt",
        [{ role: "user", content: "nonexistent" }],
        "gpt-4"
      );
      expect(result.hit).toBe(false);
    });

    it("should return miss when disabled", () => {
      service.configure({ enabled: false });
      const result = service.findCacheHit(
        "proj1",
        "prompt",
        [{ role: "user", content: "test" }],
        "gpt-4"
      );
      expect(result.hit).toBe(false);
      service.configure({ enabled: true });
    });

    it("should increment hit count on repeated access", () => {
      const messages = [{ role: "user", content: "repeated query" }];
      service.storeContext("proj1", "prompt", messages, "gpt-4", "chat");
      const first = service.findCacheHit("proj1", "prompt", messages, "gpt-4");
      expect(first.hit).toBe(true);
      const result = service.findCacheHit("proj1", "prompt", messages, "gpt-4");
      expect(result.hit).toBe(true);
      expect(result.entry!.hitCount).toBeGreaterThanOrEqual(2);
    });

    it("should miss for different model", () => {
      const messages = [{ role: "user", content: "model test" }];
      service.storeContext("proj1", "prompt", messages, "gpt-4", "chat");
      const result = service.findCacheHit("proj1", "prompt", messages, "gpt-3.5");
      expect(result.hit).toBe(false);
    });

    it("should miss for different system prompt", () => {
      const messages = [{ role: "user", content: "prompt test" }];
      service.storeContext("proj1", "prompt A", messages, "gpt-4", "chat");
      const result = service.findCacheHit("proj1", "prompt B", messages, "gpt-4");
      expect(result.hit).toBe(false);
    });
  });

  describe("invalidateProject", () => {
    it("should remove all entries for a project", () => {
      const messages = [{ role: "user", content: "test" }];
      service.storeContext("proj1", "prompt", messages, "gpt-4", "chat");
      const removed = service.invalidateProject("proj1");
      expect(removed).toBeGreaterThanOrEqual(1);
      const result = service.findCacheHit("proj1", "prompt", messages, "gpt-4");
      expect(result.hit).toBe(false);
    });

    it("should return 0 for non-existent project", () => {
      const removed = service.invalidateProject("nonexistent");
      expect(removed).toBe(0);
    });
  });

  describe("invalidateEntry", () => {
    it("should remove specific cache entry", () => {
      const messages = [{ role: "user", content: "specific" }];
      const key = service.storeContext("proj1", "prompt", messages, "gpt-4", "chat");
      const removed = service.invalidateEntry(key);
      expect(removed).toBe(true);
    });

    it("should return false for non-existent entry", () => {
      expect(service.invalidateEntry("nonexistent-key")).toBe(false);
    });
  });

  describe("getStats", () => {
    it("should return cache statistics", () => {
      const stats = service.getStats();
      expect(stats).toHaveProperty("totalEntries");
      expect(stats).toHaveProperty("totalTokensCached");
      expect(stats).toHaveProperty("hitRate");
      expect(stats).toHaveProperty("totalHits");
      expect(stats).toHaveProperty("totalMisses");
      expect(stats).toHaveProperty("avgTimeSavedMs");
      expect(stats).toHaveProperty("memoryUsageMB");
    });

    it("should track hits and misses", () => {
      service.resetStats();
      const messages = [{ role: "user", content: "stats test" }];
      service.storeContext("proj1", "prompt", messages, "gpt-4", "chat");
      service.findCacheHit("proj1", "prompt", messages, "gpt-4");
      service.findCacheHit("proj1", "other", [{ role: "user", content: "miss" }], "gpt-4");
      const stats = service.getStats();
      expect(stats.totalHits).toBeGreaterThanOrEqual(1);
      expect(stats.totalMisses).toBeGreaterThanOrEqual(1);
    });
  });

  describe("getProjectEntries", () => {
    it("should return entries for a project", () => {
      service.storeContext("proj1", "prompt", [{ role: "user", content: "a" }], "gpt-4", "chat");
      const entries = service.getProjectEntries("proj1");
      expect(entries.length).toBeGreaterThanOrEqual(1);
      expect(entries[0].projectId).toBe("proj1");
    });

    it("should return empty array for non-existent project", () => {
      expect(service.getProjectEntries("nonexistent")).toEqual([]);
    });
  });

  describe("clearAll", () => {
    it("should clear all entries and reset stats", () => {
      service.storeContext("proj1", "prompt", [{ role: "user", content: "x" }], "gpt-4", "chat");
      service.clearAll();
      const stats = service.getStats();
      expect(stats.totalEntries).toBe(0);
      expect(stats.totalHits).toBe(0);
      expect(stats.totalMisses).toBe(0);
    });
  });

  describe("resetStats", () => {
    it("should reset hit/miss counters", () => {
      service.findCacheHit("proj1", "p", [{ role: "user", content: "x" }], "gpt-4");
      service.resetStats();
      const stats = service.getStats();
      expect(stats.totalHits).toBe(0);
      expect(stats.totalMisses).toBe(0);
    });
  });

  describe("destroy", () => {
    it("should clean up resources", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
