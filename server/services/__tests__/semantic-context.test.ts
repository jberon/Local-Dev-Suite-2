import { describe, it, expect, beforeEach, vi } from "vitest";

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

const mockFetch = vi.fn();
global.fetch = mockFetch;

import { semanticContextService } from "../semantic-context.service";

describe("SemanticContextService", () => {
  const service = semanticContextService;

  beforeEach(() => {
    service.destroy();
    mockFetch.mockReset();
    mockFetch.mockRejectedValue(new Error("network unavailable"));
  });

  describe("getInstance", () => {
    it("should return a defined instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("indexProject", () => {
    it("should index files with function boundaries", async () => {
      const files = [
        {
          path: "src/utils.ts",
          content: `export function add(a: number, b: number) {\n  return a + b;\n}\n\nexport function subtract(a: number, b: number) {\n  return a - b;\n}`,
        },
      ];
      await service.indexProject("proj1", files);
      const stats = service.getIndexStats("proj1");
      expect(stats).not.toBeNull();
      expect(stats!.totalChunks).toBeGreaterThan(0);
      expect(stats!.totalFiles).toBe(1);
    });

    it("should handle empty files gracefully", async () => {
      const files = [{ path: "empty.ts", content: "" }];
      await service.indexProject("proj1", files);
      const stats = service.getIndexStats("proj1");
      expect(stats).toBeNull();
    });

    it("should chunk files with no recognized boundaries into blocks", async () => {
      const lines = Array.from({ length: 100 }, (_, i) => `const x${i} = ${i};`).join("\n");
      const files = [{ path: "data.ts", content: lines }];
      await service.indexProject("proj1", files);
      const stats = service.getIndexStats("proj1");
      expect(stats).not.toBeNull();
      expect(stats!.totalChunks).toBeGreaterThan(0);
    });

    it("should detect class boundaries", async () => {
      const files = [
        {
          path: "src/service.ts",
          content: `export class MyService {\n  doWork() { return 1; }\n}`,
        },
      ];
      await service.indexProject("proj1", files);
      const stats = service.getIndexStats("proj1");
      expect(stats).not.toBeNull();
      expect(stats!.totalChunks).toBeGreaterThanOrEqual(1);
    });

    it("should detect interface boundaries", async () => {
      const files = [
        {
          path: "src/types.ts",
          content: `export interface User {\n  name: string;\n  age: number;\n}`,
        },
      ];
      await service.indexProject("proj1", files);
      const stats = service.getIndexStats("proj1");
      expect(stats).not.toBeNull();
    });

    it("should detect hook patterns", async () => {
      const files = [
        {
          path: "src/hooks.ts",
          content: `export function useCounter() {\n  const [count, setCount] = useState(0);\n  return count;\n}`,
        },
      ];
      await service.indexProject("proj1", files);
      const stats = service.getIndexStats("proj1");
      expect(stats).not.toBeNull();
    });
  });

  describe("retrieve", () => {
    it("should return empty array for non-indexed project", async () => {
      const results = await service.retrieve("unknown", "query");
      expect(results).toEqual([]);
    });

    it("should retrieve relevant chunks after indexing", async () => {
      const files = [
        {
          path: "src/math.ts",
          content: `export function multiply(a: number, b: number) {\n  return a * b;\n}`,
        },
      ];
      await service.indexProject("proj1", files);
      const results = await service.retrieve("proj1", "multiply numbers");
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].chunk).toBeDefined();
      expect(results[0].similarity).toBeGreaterThanOrEqual(0);
    });

    it("should respect topK parameter", async () => {
      const files = [
        {
          path: "src/a.ts",
          content: `export function fn1() { return 1; }\nexport function fn2() { return 2; }\nexport function fn3() { return 3; }`,
        },
      ];
      await service.indexProject("proj1", files);
      const results = await service.retrieve("proj1", "function", 1);
      expect(results.length).toBeLessThanOrEqual(1);
    });
  });

  describe("getContextForGeneration", () => {
    it("should return empty string for non-indexed project", async () => {
      const result = await service.getContextForGeneration("unknown", "query");
      expect(result).toBe("");
    });

    it("should return context string after indexing", async () => {
      const files = [
        {
          path: "src/api.ts",
          content: `export function fetchUsers() {\n  return fetch("/api/users");\n}`,
        },
      ];
      await service.indexProject("proj1", files);
      const context = await service.getContextForGeneration("proj1", "fetch users");
      expect(context.length).toBeGreaterThan(0);
      expect(context).toContain("src/api.ts");
    });
  });

  describe("invalidateProject", () => {
    it("should remove index for project", async () => {
      const files = [{ path: "a.ts", content: `export function a() {}` }];
      await service.indexProject("proj1", files);
      expect(service.getIndexStats("proj1")).not.toBeNull();
      service.invalidateProject("proj1");
      expect(service.getIndexStats("proj1")).toBeNull();
    });

    it("should handle invalidating non-existent project", () => {
      expect(() => service.invalidateProject("nonexistent")).not.toThrow();
    });
  });

  describe("getIndexStats", () => {
    it("should return null for non-indexed project", () => {
      expect(service.getIndexStats("unknown")).toBeNull();
    });

    it("should return stats object after indexing", async () => {
      const files = [{ path: "a.ts", content: `export function a() { return 1; }` }];
      await service.indexProject("proj1", files);
      const stats = service.getIndexStats("proj1");
      expect(stats).toMatchObject({
        totalChunks: expect.any(Number),
        totalFiles: 1,
        lastIndexed: expect.any(Number),
        embeddingDim: 256,
      });
    });
  });

  describe("destroy", () => {
    it("should clear all indices", async () => {
      const files = [{ path: "a.ts", content: `export function a() {}` }];
      await service.indexProject("proj1", files);
      service.destroy();
      expect(service.getIndexStats("proj1")).toBeNull();
    });
  });
});
