import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { dependencyGraphService } from "../dependency-graph.service";

describe("DependencyGraphService", () => {
  const service = dependencyGraphService;

  beforeEach(() => {
    service.invalidateGraph("test-project");
  });

  describe("getInstance", () => {
    it("should return a valid instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("buildGraph", () => {
    it("should build a graph from files", () => {
      const files = [
        { path: "src/index.ts", content: "import { foo } from './utils';\nfoo();" },
        { path: "src/utils.ts", content: "export function foo() {}" },
      ];

      const graph = service.buildGraph("test-project", files);
      expect(graph.nodes.size).toBe(2);
      expect(graph.entryPoints.length).toBeGreaterThan(0);
    });

    it("should detect imports between files", () => {
      const files = [
        { path: "src/app.ts", content: "import { helper } from './helper';" },
        { path: "src/helper.ts", content: "export const helper = () => {};" },
      ];

      const graph = service.buildGraph("test-project", files);
      const appNode = graph.nodes.get("src/app.ts");
      expect(appNode!.imports).toContain("src/helper.ts");
    });

    it("should detect importedBy relationships", () => {
      const files = [
        { path: "src/app.ts", content: "import { helper } from './helper';" },
        { path: "src/helper.ts", content: "export const helper = () => {};" },
      ];

      const graph = service.buildGraph("test-project", files);
      const helperNode = graph.nodes.get("src/helper.ts");
      expect(helperNode!.importedBy).toContain("src/app.ts");
    });

    it("should identify entry points (files not imported by others)", () => {
      const files = [
        { path: "src/main.ts", content: "import { utils } from './utils';" },
        { path: "src/utils.ts", content: "export const utils = {};" },
      ];

      const graph = service.buildGraph("test-project", files);
      expect(graph.entryPoints).toContain("src/main.ts");
      expect(graph.entryPoints).not.toContain("src/utils.ts");
    });

    it("should extract exports", () => {
      const files = [
        { path: "src/lib.ts", content: "export function hello() {}\nexport const world = 1;" },
      ];

      const graph = service.buildGraph("test-project", files);
      const node = graph.nodes.get("src/lib.ts");
      expect(node!.exports).toContain("hello");
      expect(node!.exports).toContain("world");
    });

    it("should handle require syntax", () => {
      const files = [
        { path: "src/app.js", content: "const util = require('./util');" },
        { path: "src/util.js", content: "module.exports = {};" },
      ];

      const graph = service.buildGraph("test-project", files);
      const appNode = graph.nodes.get("src/app.js");
      expect(appNode!.imports).toContain("src/util.js");
    });

    it("should handle files with no imports or exports", () => {
      const files = [
        { path: "src/empty.ts", content: "const x = 1;" },
      ];

      const graph = service.buildGraph("test-project", files);
      const node = graph.nodes.get("src/empty.ts");
      expect(node!.imports).toEqual([]);
    });

    it("should store graph for retrieval", () => {
      const files = [{ path: "src/index.ts", content: "const x = 1;" }];
      service.buildGraph("test-project", files);
      const graph = service.getGraph("test-project");
      expect(graph).toBeDefined();
    });
  });

  describe("getContextForRefinement", () => {
    const files = [
      { path: "src/app.ts", content: "import { api } from './api';\nimport { utils } from './utils';\napi();" },
      { path: "src/api.ts", content: "import { http } from './http';\nexport const api = () => {};" },
      { path: "src/utils.ts", content: "export const utils = {};" },
      { path: "src/http.ts", content: "export const http = {};" },
      { path: "shared/types.ts", content: "export interface User {}" },
    ];

    it("should return context files for a target", () => {
      const context = service.getContextForRefinement("test-project", "src/app.ts", files);
      expect(context.primaryFile).toBe("src/app.ts");
      expect(context.contextFiles.length).toBeGreaterThan(0);
    });

    it("should include direct imports as high relevance", () => {
      const context = service.getContextForRefinement("test-project", "src/app.ts", files);
      const apiContext = context.contextFiles.find(cf => cf.path === "src/api.ts");
      expect(apiContext).toBeDefined();
      expect(apiContext!.relevance).toBe(0.9);
    });

    it("should include transitive imports", () => {
      const context = service.getContextForRefinement("test-project", "src/app.ts", files);
      const httpContext = context.contextFiles.find(cf => cf.path === "src/http.ts");
      expect(httpContext).toBeDefined();
      expect(httpContext!.relevance).toBe(0.4);
    });

    it("should include shared/types files", () => {
      const context = service.getContextForRefinement("test-project", "src/app.ts", files);
      const sharedContext = context.contextFiles.find(cf => cf.path === "shared/types.ts");
      expect(sharedContext).toBeDefined();
    });

    it("should return empty context for non-existent target", () => {
      service.buildGraph("test-project", files);
      const context = service.getContextForRefinement("test-project", "src/nonexistent.ts", files);
      expect(context.contextFiles).toEqual([]);
      expect(context.totalTokenEstimate).toBe(0);
    });

    it("should respect maxContextTokens limit", () => {
      const context = service.getContextForRefinement("test-project", "src/app.ts", files, 10);
      expect(context.totalTokenEstimate).toBeLessThanOrEqual(10);
    });
  });

  describe("buildRefinementContext", () => {
    const files = [
      { path: "src/app.ts", content: "import { api } from './api';\napi();" },
      { path: "src/api.ts", content: "export const api = () => {};" },
    ];

    it("should return formatted context string", () => {
      const context = service.buildRefinementContext("test-project", "src/app.ts", files, "refine this");
      expect(typeof context).toBe("string");
      if (context.length > 0) {
        expect(context).toContain("Related Files Context");
      }
    });

    it("should return empty string when no context files found", () => {
      const context = service.buildRefinementContext(
        "test-project",
        "src/nonexistent.ts",
        files,
        "refine this"
      );
      service.buildGraph("test-project", files);
      const context2 = service.buildRefinementContext(
        "test-project",
        "src/nonexistent.ts",
        files,
        "refine this"
      );
      expect(context2).toBe("");
    });
  });

  describe("invalidateGraph", () => {
    it("should remove cached graph", () => {
      const files = [{ path: "src/index.ts", content: "const x = 1;" }];
      service.buildGraph("test-project", files);
      service.invalidateGraph("test-project");
      expect(service.getGraph("test-project")).toBeUndefined();
    });
  });

  describe("getGraph", () => {
    it("should return undefined for unknown project", () => {
      expect(service.getGraph("unknown-project")).toBeUndefined();
    });
  });

  describe("destroy", () => {
    it("should not throw when destroying", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
