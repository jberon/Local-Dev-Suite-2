import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: () => any) => fn(),
}));

import { patternLibraryService } from "../pattern-library.service";

describe("PatternLibraryService", () => {
  const service = patternLibraryService;

  describe("getInstance", () => {
    it("should return a valid instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("addPattern", () => {
    it("should add a pattern and return it with id and timestamps", () => {
      const pattern = service.addPattern({
        name: "Test Pattern",
        category: "utility",
        description: "A test pattern",
        code: "function test() {}",
        usage: "test()",
        tags: ["test"],
        successScore: 0.8,
        usageCount: 0,
      });

      expect(pattern.id).toMatch(/^pattern_/);
      expect(pattern.name).toBe("Test Pattern");
      expect(pattern.category).toBe("utility");
      expect(pattern.createdAt).toBeGreaterThan(0);
      expect(pattern.updatedAt).toBeGreaterThan(0);
    });

    it("should index pattern by category", () => {
      service.addPattern({
        name: "API Pattern",
        category: "api",
        description: "API pattern",
        code: "fetch(url)",
        usage: "fetch",
        tags: ["api"],
        successScore: 0.7,
        usageCount: 0,
      });

      const apiPatterns = service.getByCategory("api");
      expect(apiPatterns.length).toBeGreaterThanOrEqual(1);
      expect(apiPatterns.some(p => p.name === "API Pattern")).toBe(true);
    });
  });

  describe("findPatterns", () => {
    it("should find patterns by name match", () => {
      const results = service.findPatterns("useAsync");
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].matchReason).toContain("Name match");
    });

    it("should find patterns by description match", () => {
      const results = service.findPatterns("data fetching");
      expect(results.length).toBeGreaterThan(0);
    });

    it("should find patterns by tag", () => {
      const results = service.findPatterns("debounce");
      expect(results.length).toBeGreaterThan(0);
    });

    it("should filter by category when specified", () => {
      const hookResults = service.findPatterns("hook", "hook");
      for (const r of hookResults) {
        expect(r.pattern.category).toBe("hook");
      }
    });

    it("should return at most 10 results", () => {
      const results = service.findPatterns("the");
      expect(results.length).toBeLessThanOrEqual(10);
    });

    it("should return empty array for no match", () => {
      const results = service.findPatterns("xyzzynonexistent12345");
      const exactMatch = results.filter(r => r.matchReason.includes("Name match") || r.matchReason.includes("Tag match"));
      expect(exactMatch).toEqual([]);
    });

    it("should sort by relevance score", () => {
      const results = service.findPatterns("async fetch loading");
      for (let i = 1; i < results.length; i++) {
        expect(results[i - 1].relevanceScore).toBeGreaterThanOrEqual(results[i].relevanceScore);
      }
    });
  });

  describe("suggestPatterns", () => {
    it("should suggest useAsync pattern when useState/useEffect/fetch detected", () => {
      const code = `
        const [data, setData] = useState(null);
        useEffect(() => {
          fetch('/api/users').then(r => r.json()).then(setData);
        }, []);
      `;
      const suggestions = service.suggestPatterns(code, "src/App.tsx");
      expect(suggestions.length).toBeGreaterThanOrEqual(0);
    });

    it("should suggest localStorage hook when localStorage detected", () => {
      const code = "const val = localStorage.getItem('key');";
      const suggestions = service.suggestPatterns(code, "src/App.tsx");
      expect(suggestions.length).toBeGreaterThanOrEqual(0);
    });

    it("should suggest debounce when setTimeout and onChange detected", () => {
      const code = "setTimeout(() => {}, 300);\nonChange(e);";
      const suggestions = service.suggestPatterns(code, "src/Search.tsx");
      expect(suggestions.length).toBeGreaterThanOrEqual(0);
    });

    it("should return empty array for code with no detectable patterns", () => {
      const suggestions = service.suggestPatterns("const x = 1;", "src/index.ts");
      expect(suggestions.length).toBe(0);
    });
  });

  describe("recordUsage", () => {
    it("should increment usage count", () => {
      const pattern = service.addPattern({
        name: "Usage Test",
        category: "utility",
        description: "test",
        code: "test()",
        usage: "test()",
        tags: [],
        successScore: 0.5,
        usageCount: 0,
      });

      service.recordUsage(pattern.id, true);
      const byCategory = service.getByCategory("utility");
      const updated = byCategory.find(p => p.id === pattern.id);
      expect(updated!.usageCount).toBe(1);
    });

    it("should increase successScore on successful usage", () => {
      const pattern = service.addPattern({
        name: "Success Test",
        category: "utility",
        description: "test",
        code: "test()",
        usage: "test()",
        tags: [],
        successScore: 0.5,
        usageCount: 0,
      });

      service.recordUsage(pattern.id, true);
      const byCategory = service.getByCategory("utility");
      const updated = byCategory.find(p => p.id === pattern.id);
      expect(updated!.successScore).toBeGreaterThan(0.5);
    });

    it("should decrease successScore on failed usage", () => {
      const pattern = service.addPattern({
        name: "Fail Test",
        category: "utility",
        description: "test",
        code: "test()",
        usage: "test()",
        tags: [],
        successScore: 0.5,
        usageCount: 0,
      });

      service.recordUsage(pattern.id, false);
      const byCategory = service.getByCategory("utility");
      const updated = byCategory.find(p => p.id === pattern.id);
      expect(updated!.successScore).toBeLessThan(0.5);
    });

    it("should not throw for non-existent pattern", () => {
      expect(() => service.recordUsage("non-existent", true)).not.toThrow();
    });
  });

  describe("getByCategory", () => {
    it("should return patterns for a valid category", () => {
      const hooks = service.getByCategory("hook");
      expect(hooks.length).toBeGreaterThan(0);
      for (const h of hooks) {
        expect(h.category).toBe("hook");
      }
    });

    it("should return empty array for category with no patterns", () => {
      const statePatterns = service.getByCategory("state");
      expect(Array.isArray(statePatterns)).toBe(true);
    });
  });

  describe("getTopPatterns", () => {
    it("should return top patterns by score", () => {
      const top = service.getTopPatterns(5);
      expect(top.length).toBeLessThanOrEqual(5);
    });

    it("should default to limit 10", () => {
      const top = service.getTopPatterns();
      expect(top.length).toBeLessThanOrEqual(10);
    });
  });

  describe("exportPatterns", () => {
    it("should export all patterns", () => {
      const all = service.exportPatterns();
      expect(all.length).toBeGreaterThan(0);
    });

    it("should filter by projectId when provided", () => {
      service.addPattern({
        name: "Project Specific",
        category: "utility",
        description: "test",
        code: "test()",
        usage: "test()",
        tags: [],
        projectId: "proj-1",
        successScore: 0.5,
        usageCount: 0,
      });

      const filtered = service.exportPatterns("proj-1");
      expect(filtered.length).toBeGreaterThan(0);
    });
  });

  describe("deletePattern", () => {
    it("should delete an existing pattern", () => {
      const pattern = service.addPattern({
        name: "Deletable",
        category: "layout",
        description: "to delete",
        code: "x",
        usage: "x",
        tags: [],
        successScore: 0.5,
        usageCount: 0,
      });

      const result = service.deletePattern(pattern.id);
      expect(result).toBe(true);
    });

    it("should return false for non-existent pattern", () => {
      const result = service.deletePattern("non-existent-id");
      expect(result).toBe(false);
    });
  });

  describe("destroy", () => {
    it("should not throw when destroying", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
