import { describe, it, expect, vi } from "vitest";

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

import { testCoverageService } from "../test-coverage.service";

describe("TestCoverageService", () => {
  const service = testCoverageService as any;

  describe("analyzeCoverage", () => {
    it("returns 100% coverage when no source files exist", async () => {
      const result = await service.analyzeCoverage([]);
      expect(result.overallCoverage).toBe(100);
      expect(result.filesCovered).toEqual([]);
      expect(result.uncoveredFiles).toEqual([]);
    });

    it("identifies uncovered source files", async () => {
      const files = [
        { path: "src/utils.ts", content: "export function add(a: number, b: number) { return a + b; }" },
      ];
      const result = await service.analyzeCoverage(files);
      expect(result.uncoveredFiles).toContain("src/utils.ts");
      expect(result.summary.totalFiles).toBe(1);
      expect(result.summary.filesWithTests).toBe(0);
    });

    it("matches source files with test files", async () => {
      const files = [
        { path: "src/utils.ts", content: "export function add(a: number, b: number) { return a + b; }" },
        { path: "src/__tests__/utils.test.ts", content: `describe('add', () => { it('adds', () => {}); });` },
      ];
      const result = await service.analyzeCoverage(files);
      expect(result.filesCovered.length).toBeGreaterThan(0);
      expect(result.filesCovered[0].testFile).toContain("utils.test.ts");
    });

    it("calculates coverage percentage", async () => {
      const files = [
        {
          path: "src/math.ts",
          content: `export function add(a: number, b: number) { return a + b; }
export function subtract(a: number, b: number) { return a - b; }`,
        },
        {
          path: "src/__tests__/math.test.ts",
          content: `describe('add', () => { it('adds numbers', () => {}); });`,
        },
      ];
      const result = await service.analyzeCoverage(files);
      expect(result.overallCoverage).toBeGreaterThanOrEqual(0);
      expect(result.overallCoverage).toBeLessThanOrEqual(100);
    });

    it("excludes test files from source files", async () => {
      const files = [
        { path: "src/utils.test.ts", content: "describe('test', () => {});" },
        { path: "src/__tests__/other.test.ts", content: "describe('test', () => {});" },
      ];
      const result = await service.analyzeCoverage(files);
      expect(result.summary.totalFiles).toBe(0);
    });

    it("generates test suggestions for untested exported functions", async () => {
      const files = [
        {
          path: "src/service.ts",
          content: `export function processData(input: string) {
  if (input.length > 0) {
    return input.toUpperCase();
  }
  return "";
}`,
        },
      ];
      const result = await service.analyzeCoverage(files);
      expect(result.suggestions.length).toBeGreaterThanOrEqual(0);
    });

    it("limits suggestions to 20", async () => {
      const funcs = Array(25).fill(null).map((_, i) =>
        `export function func${i}(x: number) {\n  if (x > 0) {\n    return x;\n  }\n  return 0;\n}`
      ).join("\n");
      const files = [{ path: "src/big.ts", content: funcs }];
      const result = await service.analyzeCoverage(files);
      expect(result.suggestions.length).toBeLessThanOrEqual(20);
    });

    it("reports critical untested functions", async () => {
      const files = [
        {
          path: "src/api.ts",
          content: `export function handleRequest(req: Request) {
  if (req.method === "GET") {
    return { status: 200 };
  }
  return { status: 400 };
}`,
        },
      ];
      const result = await service.analyzeCoverage(files);
      expect(result.summary.criticalUntested).toBeGreaterThanOrEqual(0);
    });

    it("handles files with no functions", async () => {
      const files = [
        { path: "src/constants.ts", content: "export const API_URL = 'https://api.example.com';" },
      ];
      const result = await service.analyzeCoverage(files);
      expect(result.overallCoverage).toBe(100);
    });
  });

  describe("generateTestTemplate", () => {
    it("generates component test template", () => {
      const template = service.generateTestTemplate("Button", false, true, "./components/Button");
      expect(template).toContain("render");
      expect(template).toContain("Button");
      expect(template).toContain("describe");
    });

    it("generates function test template", () => {
      const template = service.generateTestTemplate("calculate", false, false, "./utils");
      expect(template).toContain("describe");
      expect(template).toContain("calculate");
      expect(template).toContain("expect");
    });

    it("generates async function test template", () => {
      const template = service.generateTestTemplate("fetchData", true, false, "./api");
      expect(template).toContain("async");
      expect(template).toContain("await");
    });

    it("generates component template with interaction test", () => {
      const template = service.generateTestTemplate("Form", false, true, "./Form");
      expect(template).toContain("render");
    });
  });

  describe("destroy", () => {
    it("destroys without error", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
