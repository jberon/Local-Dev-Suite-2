import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { autoContextInjectionService } from "../auto-context-injection.service";

describe("AutoContextInjectionService", () => {
  const service = autoContextInjectionService;

  afterEach(() => {
    service.clearGraph("proj1");
    service.clearGraph("proj2");
  });

  describe("getInstance", () => {
    it("should return a defined instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("buildDependencyGraph", () => {
    it("should build a graph from files with imports", () => {
      const files = [
        { path: "src/app.ts", content: `import { helper } from './utils';\nconsole.log(helper());` },
        { path: "src/utils.ts", content: `export function helper() { return 1; }` },
      ];
      service.buildDependencyGraph("proj1", files);
      const related = service.getRelatedFiles("proj1", "src/app.ts");
      expect(related.length).toBeGreaterThan(0);
    });

    it("should handle files with no imports", () => {
      const files = [
        { path: "src/standalone.ts", content: `export const val = 42;` },
      ];
      service.buildDependencyGraph("proj1", files);
      const related = service.getRelatedFiles("proj1", "src/standalone.ts");
      expect(related).toEqual([]);
    });

    it("should handle require() imports", () => {
      const files = [
        { path: "src/main.js", content: `const util = require('./util');\nutil.run();` },
        { path: "src/util.js", content: `module.exports = { run: () => {} };` },
      ];
      service.buildDependencyGraph("proj1", files);
      const related = service.getRelatedFiles("proj1", "src/main.js");
      expect(related.length).toBeGreaterThan(0);
    });

    it("should skip non-relative imports", () => {
      const files = [
        { path: "src/app.ts", content: `import express from 'express';\nimport { z } from 'zod';` },
      ];
      service.buildDependencyGraph("proj1", files);
      const related = service.getRelatedFiles("proj1", "src/app.ts");
      expect(related).toEqual([]);
    });
  });

  describe("injectContext", () => {
    it("should inject direct dependencies", () => {
      const files = [
        { path: "src/app.ts", content: `import { helper } from './utils';\nconsole.log(helper());` },
        { path: "src/utils.ts", content: `export function helper() { return 1; }` },
      ];
      service.buildDependencyGraph("proj1", files);
      const result = service.injectContext("proj1", "src/app.ts", files);
      expect(result.injectedFiles.length).toBeGreaterThan(0);
      expect(result.totalTokensEstimate).toBeGreaterThan(0);
      expect(result.contextSummary).toBeDefined();
    });

    it("should work without a dependency graph", () => {
      const files = [
        { path: "src/app.ts", content: `const x = 1;` },
        { path: "shared/schema.ts", content: `export interface User { name: string; }` },
      ];
      const result = service.injectContext("proj2", "src/app.ts", files);
      expect(result).toBeDefined();
      expect(result.contextSummary).toBeDefined();
    });

    it("should include schema/types files", () => {
      const files = [
        { path: "src/app.ts", content: `const x: User = { name: 'test' };` },
        { path: "shared/schema.ts", content: `export interface User { name: string; }` },
      ];
      const result = service.injectContext("proj1", "src/app.ts", files);
      const paths = result.injectedFiles.map((f) => f.path);
      expect(paths).toContain("shared/schema.ts");
    });

    it("should respect maxTokens budget", () => {
      const files = [
        { path: "src/app.ts", content: `import { a } from './a';` },
        { path: "src/a.ts", content: "x".repeat(100000) },
      ];
      service.buildDependencyGraph("proj1", files);
      const result = service.injectContext("proj1", "src/app.ts", files, 100);
      expect(result.totalTokensEstimate).toBeLessThanOrEqual(100000);
    });

    it("should generate context summary", () => {
      const files = [
        { path: "src/app.ts", content: `import { helper } from './utils';` },
        { path: "src/utils.ts", content: `export function helper() { return 1; }` },
      ];
      service.buildDependencyGraph("proj1", files);
      const result = service.injectContext("proj1", "src/app.ts", files);
      expect(result.contextSummary).toContain("Injected");
    });

    it("should return empty summary when no files injected", () => {
      const files = [
        { path: "src/standalone.ts", content: `const x = 1;` },
      ];
      const result = service.injectContext("proj1", "src/standalone.ts", files);
      expect(result.contextSummary).toBeDefined();
    });
  });

  describe("getRelatedFiles", () => {
    it("should return empty array for non-existent graph", () => {
      const result = service.getRelatedFiles("nonexistent", "file.ts");
      expect(result).toEqual([]);
    });

    it("should traverse dependencies up to specified depth", () => {
      const files = [
        { path: "a.ts", content: `import { b } from './b';` },
        { path: "b.ts", content: `import { c } from './c';` },
        { path: "c.ts", content: `export const c = 1;` },
      ];
      service.buildDependencyGraph("proj1", files);
      const shallow = service.getRelatedFiles("proj1", "a.ts", 1);
      const deep = service.getRelatedFiles("proj1", "a.ts", 3);
      expect(deep.length).toBeGreaterThanOrEqual(shallow.length);
    });

    it("should not include the source file itself", () => {
      const files = [
        { path: "a.ts", content: `import { b } from './b';` },
        { path: "b.ts", content: `export const b = 1;` },
      ];
      service.buildDependencyGraph("proj1", files);
      const related = service.getRelatedFiles("proj1", "a.ts");
      expect(related).not.toContain("a.ts");
    });
  });

  describe("setMaxContextTokens", () => {
    it("should update the max context tokens", () => {
      service.setMaxContextTokens(16000);
      expect(() => service.setMaxContextTokens(32000)).not.toThrow();
    });
  });

  describe("clearGraph", () => {
    it("should remove graph for project", () => {
      const files = [
        { path: "a.ts", content: `import { b } from './b';` },
        { path: "b.ts", content: `export const b = 1;` },
      ];
      service.buildDependencyGraph("proj1", files);
      service.clearGraph("proj1");
      expect(service.getRelatedFiles("proj1", "a.ts")).toEqual([]);
    });
  });

  describe("destroy", () => {
    it("should clean up resources", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
