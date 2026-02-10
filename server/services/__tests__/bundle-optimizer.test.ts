import { describe, it, expect, vi } from "vitest";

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
vi.mock("../worker-pool.service", () => ({
  WorkerPool: vi.fn().mockImplementation(() => {
    throw new Error("WorkerPool not available in tests");
  }),
}));

import { bundleOptimizerService } from "../bundle-optimizer.service";

describe("BundleOptimizerService", () => {
  const service = bundleOptimizerService;

  describe("getInstance", () => {
    it("should return a valid instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("analyzeBundle", () => {
    it("should analyze bundle with empty files", async () => {
      const result = await service.analyzeBundle([]);
      expect(result.totalSize).toBe(0);
      expect(result.fileBreakdown).toEqual([]);
      expect(result.dependencies).toEqual([]);
    });

    it("should analyze file sizes", async () => {
      const result = await service.analyzeBundle([
        { path: "src/app.tsx", content: "const x = 1;" },
        { path: "src/utils.ts", content: "export const y = 2;" },
      ]);

      expect(result.totalSize).toBeGreaterThan(0);
      expect(result.fileBreakdown.length).toBe(2);
    });

    it("should categorize component files", async () => {
      const result = await service.analyzeBundle([
        { path: "src/components/Button.tsx", content: "export const Button = () => null;" },
      ]);

      expect(result.fileBreakdown[0].type).toBe("component");
    });

    it("should categorize utility files", async () => {
      const result = await service.analyzeBundle([
        { path: "src/utils/helpers.ts", content: "export const helper = () => {};" },
      ]);

      expect(result.fileBreakdown[0].type).toBe("utility");
    });

    it("should calculate compressed sizes", async () => {
      const result = await service.analyzeBundle([
        { path: "src/app.ts", content: "x".repeat(1000) },
      ]);

      expect(result.fileBreakdown[0].compressedSize).toBeLessThan(result.fileBreakdown[0].size);
    });

    it("should sort files by size descending", async () => {
      const result = await service.analyzeBundle([
        { path: "src/small.ts", content: "x" },
        { path: "src/large.ts", content: "x".repeat(1000) },
      ]);

      expect(result.fileBreakdown[0].size).toBeGreaterThanOrEqual(result.fileBreakdown[1].size);
    });

    it("should filter out non-code files from breakdown", async () => {
      const result = await service.analyzeBundle([
        { path: "src/app.ts", content: "const x = 1;" },
        { path: "src/image.png", content: "binary" },
      ]);

      expect(result.fileBreakdown.length).toBe(1);
    });

    it("should detect dependencies from imports", async () => {
      const result = await service.analyzeBundle([
        {
          path: "src/app.ts",
          content: "import React from 'react';\nimport lodash from 'lodash';",
        },
      ]);

      expect(result.dependencies.length).toBeGreaterThanOrEqual(2);
      expect(result.dependencies.some(d => d.name === "react")).toBe(true);
      expect(result.dependencies.some(d => d.name === "lodash")).toBe(true);
    });

    it("should use known dependency sizes", async () => {
      const result = await service.analyzeBundle([
        { path: "src/app.ts", content: "import React from 'react';" },
      ]);

      const reactDep = result.dependencies.find(d => d.name === "react");
      expect(reactDep!.estimatedSize).toBe(6500);
    });

    it("should identify tree-shakeable packages", async () => {
      const result = await service.analyzeBundle([
        { path: "src/app.ts", content: "import { format } from 'date-fns';" },
      ]);

      const dateFns = result.dependencies.find(d => d.name === "date-fns");
      expect(dateFns!.canBeTreeShaken).toBe(true);
    });

    it("should provide alternatives for known packages", async () => {
      const result = await service.analyzeBundle([
        { path: "src/app.ts", content: "import moment from 'moment';" },
      ]);

      const momentDep = result.dependencies.find(d => d.name === "moment");
      expect(momentDep!.alternatives).toBeDefined();
      expect(momentDep!.alternatives!.length).toBeGreaterThan(0);
    });

    it("should suggest code splitting for large files", async () => {
      const result = await service.analyzeBundle([
        { path: "src/huge.ts", content: "x".repeat(60000) },
      ]);

      const splitSuggestion = result.suggestions.find(s => s.type === "code_splitting");
      expect(splitSuggestion).toBeDefined();
      expect(splitSuggestion!.priority).toBe("high");
    });

    it("should suggest lazy loading for page components", async () => {
      const result = await service.analyzeBundle([
        {
          path: "src/pages/Dashboard.tsx",
          content: "export function Dashboard() { return null; }",
        },
      ]);

      const lazySuggestion = result.suggestions.find(s => s.type === "lazy_loading");
      expect(lazySuggestion).toBeDefined();
    });

    it("should suggest alternatives for large dependencies", async () => {
      const result = await service.analyzeBundle([
        { path: "src/app.ts", content: "import moment from 'moment';" },
      ]);

      const largeDep = result.suggestions.find(s => s.type === "large_dependency");
      expect(largeDep).toBeDefined();
    });

    it("should suggest converting namespace imports", async () => {
      const result = await service.analyzeBundle([
        {
          path: "src/components/Chart.tsx",
          content: "import * as d3 from 'd3';\nd3.select('body');",
        },
      ]);

      const treeSuggestion = result.suggestions.find(
        s => s.type === "tree_shaking" && s.message?.includes("Namespace")
      );
      expect(treeSuggestion).toBeDefined();
    });

    it("should sort suggestions by priority and savings", async () => {
      const result = await service.analyzeBundle([
        { path: "src/huge.ts", content: "x".repeat(60000) },
        { path: "src/pages/Home.tsx", content: "export default function Home() {}" },
        { path: "src/app.ts", content: "import moment from 'moment';" },
      ]);

      if (result.suggestions.length > 1) {
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        for (let i = 1; i < result.suggestions.length; i++) {
          const prev = priorityOrder[result.suggestions[i - 1].priority];
          const curr = priorityOrder[result.suggestions[i].priority];
          expect(prev).toBeLessThanOrEqual(curr);
        }
      }
    });

    it("should calculate potential savings", async () => {
      const result = await service.analyzeBundle([
        { path: "src/huge.ts", content: "x".repeat(60000) },
      ]);

      expect(result.potentialSavings).toBeGreaterThan(0);
    });
  });

  describe("estimateBundleSize", () => {
    it("should estimate size for known dependencies", () => {
      const size = service.estimateBundleSize(["react", "react-dom"]);
      expect(size).toBe(6500 + 42000);
    });

    it("should use default for unknown dependencies", () => {
      const size = service.estimateBundleSize(["unknown-pkg"]);
      expect(size).toBe(10000);
    });

    it("should handle scoped packages", () => {
      const size = service.estimateBundleSize(["@tanstack/react-query"]);
      expect(size).toBe(25000);
    });

    it("should return 0 for empty array", () => {
      const size = service.estimateBundleSize([]);
      expect(size).toBe(0);
    });
  });

  describe("getSizeBreakdown", () => {
    it("should categorize and total file sizes", () => {
      const breakdown = service.getSizeBreakdown([
        { path: "src/components/App.tsx", content: "hello" },
        { path: "src/utils/helper.ts", content: "world" },
      ]);

      expect(breakdown.total).toBeGreaterThan(0);
      expect(breakdown.byType.component).toBeGreaterThan(0);
      expect(breakdown.byType.utility).toBeGreaterThan(0);
    });

    it("should return zeros for empty files", () => {
      const breakdown = service.getSizeBreakdown([]);
      expect(breakdown.total).toBe(0);
    });
  });

  describe("destroy", () => {
    it("should not throw when destroying", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
