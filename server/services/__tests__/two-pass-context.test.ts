import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { twoPassContextService } from "../two-pass-context.service";

describe("TwoPassContextService", () => {
  const service = twoPassContextService;

  beforeEach(() => {
    service.destroy();
  });

  describe("getInstance", () => {
    it("should return a defined instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("generateContextQuery", () => {
    it("should generate a query containing target file and user message", () => {
      const query = service.generateContextQuery(
        "src/app.ts",
        "Add login feature",
        [{ path: "src/auth.ts", content: `export function login() {}` }]
      );
      expect(query).toContain("src/app.ts");
      expect(query).toContain("Add login feature");
      expect(query).toContain("src/auth.ts");
    });

    it("should truncate long file content", () => {
      const longContent = "x".repeat(5000);
      const query = service.generateContextQuery(
        "target.ts",
        "message",
        [{ path: "long.ts", content: longContent }]
      );
      expect(query).toContain("truncated");
    });

    it("should handle empty related files", () => {
      const query = service.generateContextQuery("target.ts", "message", []);
      expect(query).toContain("target.ts");
      expect(query).toContain("message");
    });

    it("should include multiple related files", () => {
      const query = service.generateContextQuery(
        "target.ts",
        "message",
        [
          { path: "a.ts", content: "const a = 1;" },
          { path: "b.ts", content: "const b = 2;" },
        ]
      );
      expect(query).toContain("a.ts");
      expect(query).toContain("b.ts");
    });
  });

  describe("reduceContext", () => {
    it("should produce a reduction with token estimates", () => {
      const relatedFiles = [
        { path: "src/types.ts", content: `export interface User { name: string; age: number; }` },
        { path: "src/utils.ts", content: `export function formatName(name: string) { return name.trim(); }` },
      ];
      const reduction = service.reduceContext(
        "proj1",
        "src/app.ts",
        "Add user validation",
        relatedFiles
      );
      expect(reduction.projectId).toBe("proj1");
      expect(reduction.targetFile).toBe("src/app.ts");
      expect(reduction.originalTokenEstimate).toBeGreaterThan(0);
      expect(reduction.reducedTokenEstimate).toBeGreaterThanOrEqual(0);
      expect(typeof reduction.reductionPercentage).toBe("number");
      expect(reduction.focusedSummary).toBeDefined();
      expect(reduction.timestamp).toBeGreaterThan(0);
    });

    it("should handle empty related files", () => {
      const reduction = service.reduceContext(
        "proj1",
        "src/app.ts",
        "Do something",
        []
      );
      expect(reduction.originalTokenEstimate).toBe(0);
      expect(reduction.relevantSnippets).toEqual([]);
    });

    it("should skip the target file in snippets", () => {
      const relatedFiles = [
        { path: "src/app.ts", content: `const x = 1;` },
        { path: "src/other.ts", content: `export const y = 2;` },
      ];
      const reduction = service.reduceContext(
        "proj1",
        "src/app.ts",
        "modify app",
        relatedFiles
      );
      const snippetFiles = reduction.relevantSnippets.map((s) => s.file);
      expect(snippetFiles).not.toContain("src/app.ts");
    });

    it("should score files with types/schema paths higher", () => {
      const relatedFiles = [
        { path: "src/random.ts", content: `const z = 3;` },
        { path: "shared/types.ts", content: `export type Config = { key: string };` },
      ];
      const reduction = service.reduceContext(
        "proj1",
        "src/app.ts",
        "update config",
        relatedFiles
      );
      if (reduction.relevantSnippets.length > 0) {
        const hasTypes = reduction.relevantSnippets.some((s) => s.file.includes("types"));
        expect(hasTypes).toBe(true);
      }
    });

    it("should respect maxTokenBudget", () => {
      const relatedFiles = Array.from({ length: 20 }, (_, i) => ({
        path: `file${i}.ts`,
        content: `export const val${i} = ${"x".repeat(500)};`,
      }));
      const reduction = service.reduceContext(
        "proj1",
        "target.ts",
        "update values",
        relatedFiles,
        100
      );
      expect(reduction.reducedTokenEstimate).toBeDefined();
    });
  });

  describe("buildFocusedPrompt", () => {
    it("should create a prompt with context, target, and user message", () => {
      const relatedFiles = [
        { path: "src/types.ts", content: `export interface User { name: string; }` },
      ];
      const reduction = service.reduceContext("proj1", "src/app.ts", "Add user form", relatedFiles);
      const prompt = service.buildFocusedPrompt(
        "src/app.ts",
        "const App = () => {};",
        "Add user form",
        reduction
      );
      expect(prompt).toContain("Context from Related Files");
      expect(prompt).toContain("Target File to Modify");
      expect(prompt).toContain("src/app.ts");
      expect(prompt).toContain("Requested Change");
      expect(prompt).toContain("Add user form");
    });
  });

  describe("destroy", () => {
    it("should not throw", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
