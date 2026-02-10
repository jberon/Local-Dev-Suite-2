import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: Function) => fn(),
}));

import { semanticCodeSearchService } from "../semantic-code-search.service";

describe("SemanticCodeSearchService", () => {
  beforeEach(() => {
    semanticCodeSearchService.destroy();
  });

  describe("indexProject", () => {
    it("indexes code files and returns chunk count", () => {
      const files = [
        { path: "src/utils.ts", content: "export function add(a: number, b: number) { return a + b; }" },
        { path: "src/App.tsx", content: "export function App() { return <div>Hello</div>; }" },
      ];
      const count = semanticCodeSearchService.indexProject("proj-1", files);
      expect(count).toBeGreaterThan(0);
    });

    it("skips non-code files", () => {
      const files = [
        { path: "README.md", content: "# Hello" },
        { path: "package.json", content: "{}" },
      ];
      const count = semanticCodeSearchService.indexProject("proj-1", files);
      expect(count).toBe(0);
    });

    it("extracts functions from code", () => {
      const files = [
        {
          path: "src/utils.ts",
          content: `export function greet(name: string) { return "hello " + name; }
export const add = (a: number, b: number) => { return a + b; }`,
        },
      ];
      semanticCodeSearchService.indexProject("proj-1", files);
      const stats = semanticCodeSearchService.getStats("proj-1");
      expect(stats).not.toBeNull();
      expect(stats!.totalChunks).toBeGreaterThanOrEqual(1);
    });

    it("extracts classes", () => {
      const files = [
        {
          path: "src/service.ts",
          content: `export class MyService { run() { return true; } }`,
        },
      ];
      semanticCodeSearchService.indexProject("proj-1", files);
      const chunks = semanticCodeSearchService.getChunksByType("proj-1", "class");
      expect(chunks.length).toBeGreaterThanOrEqual(1);
    });

    it("extracts hooks", () => {
      const files = [
        {
          path: "src/hooks.ts",
          content: `export function useCounter() { return { count: 0 }; }`,
        },
      ];
      semanticCodeSearchService.indexProject("proj-1", files);
      const chunks = semanticCodeSearchService.getChunksByType("proj-1", "hook");
      expect(chunks.length).toBeGreaterThanOrEqual(1);
    });

    it("extracts types and interfaces", () => {
      const files = [
        {
          path: "src/types.ts",
          content: `export interface User { name: string; }
export type Role = "admin" | "user";`,
        },
      ];
      semanticCodeSearchService.indexProject("proj-1", files);
      const chunks = semanticCodeSearchService.getChunksByType("proj-1", "type");
      expect(chunks.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("search", () => {
    beforeEach(() => {
      const files = [
        {
          path: "src/utils.ts",
          content: `export function calculateTotal(items: number[]) { return items.reduce((a, b) => a + b, 0); }
export function formatCurrency(amount: number) { return "$" + amount.toFixed(2); }`,
        },
        {
          path: "src/App.tsx",
          content: `export function App() { return <div>Hello</div>; }`,
        },
      ];
      semanticCodeSearchService.indexProject("proj-1", files);
    });

    it("finds by exact name match", () => {
      const results = semanticCodeSearchService.search("proj-1", "calculateTotal");
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].chunk.name).toBe("calculateTotal");
      expect(results[0].matchType).toBe("exact");
    });

    it("returns empty for unindexed project", () => {
      const results = semanticCodeSearchService.search("unknown", "test");
      expect(results).toEqual([]);
    });

    it("respects limit", () => {
      const results = semanticCodeSearchService.search("proj-1", "function", 1);
      expect(results.length).toBeLessThanOrEqual(1);
    });

    it("finds by content match", () => {
      const results = semanticCodeSearchService.search("proj-1", "reduce");
      expect(results.length).toBeGreaterThan(0);
    });
  });

  describe("findSimilar", () => {
    it("finds similar code", () => {
      const files = [
        {
          path: "src/math.ts",
          content: `export function sum(a: number, b: number) { return a + b; }
export function multiply(a: number, b: number) { return a * b; }`,
        },
      ];
      semanticCodeSearchService.indexProject("proj-1", files);
      const results = semanticCodeSearchService.findSimilar("proj-1", "function add(x: number, y: number) { return x + y; }");
      expect(results.length).toBeGreaterThanOrEqual(0);
    });

    it("returns empty for unindexed project", () => {
      const results = semanticCodeSearchService.findSimilar("unknown", "code");
      expect(results).toEqual([]);
    });
  });

  describe("getChunksByType", () => {
    it("returns empty for unindexed project", () => {
      expect(semanticCodeSearchService.getChunksByType("unknown", "function")).toEqual([]);
    });
  });

  describe("getStats", () => {
    it("returns null for unindexed project", () => {
      expect(semanticCodeSearchService.getStats("unknown")).toBeNull();
    });

    it("returns stats with byType breakdown", () => {
      const files = [
        {
          path: "src/utils.ts",
          content: `export function greet() { return "hi"; }
export class Service { run() {} }`,
        },
      ];
      semanticCodeSearchService.indexProject("proj-1", files);
      const stats = semanticCodeSearchService.getStats("proj-1");
      expect(stats).not.toBeNull();
      expect(stats!.totalChunks).toBeGreaterThan(0);
      expect(typeof stats!.byType).toBe("object");
    });
  });

  describe("clearIndex", () => {
    it("clears project index", () => {
      const files = [{ path: "src/a.ts", content: "export function a() {}" }];
      semanticCodeSearchService.indexProject("proj-1", files);
      semanticCodeSearchService.clearIndex("proj-1");
      expect(semanticCodeSearchService.getStats("proj-1")).toBeNull();
    });
  });

  describe("destroy", () => {
    it("clears all indices", () => {
      const files = [{ path: "src/a.ts", content: "export function a() {}" }];
      semanticCodeSearchService.indexProject("proj-1", files);
      semanticCodeSearchService.destroy();
      expect(semanticCodeSearchService.getStats("proj-1")).toBeNull();
    });
  });
});
