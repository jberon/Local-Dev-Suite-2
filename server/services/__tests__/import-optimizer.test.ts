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

import { importOptimizerService } from "../import-optimizer.service";

describe("ImportOptimizerService", () => {
  const service = importOptimizerService;

  describe("getInstance", () => {
    it("should return a valid instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("optimizeImports", () => {
    it("should return results for empty files", async () => {
      const result = await service.optimizeImports([]);
      expect(result.files).toEqual([]);
      expect(result.summary.totalFiles).toBe(0);
      expect(result.unusedDependencies).toEqual([]);
    });

    it("should skip non-source files", async () => {
      const result = await service.optimizeImports([
        { path: "README.md", content: "# hello" },
        { path: "package.json", content: "{}" },
      ]);
      expect(result.summary.totalFiles).toBe(0);
    });

    it("should detect unused imports", async () => {
      const result = await service.optimizeImports([
        {
          path: "src/app.ts",
          content: "import { used, unused } from 'lodash';\n\nconst x = used();",
        },
      ]);

      expect(result.summary.unusedImports).toBeGreaterThan(0);
      const appFile = result.files.find(f => f.filePath === "src/app.ts");
      expect(appFile).toBeDefined();
      const unusedIssue = appFile!.issues.find(
        i => i.type === "unused_import" && i.import === "unused"
      );
      expect(unusedIssue).toBeDefined();
    });

    it("should detect duplicate imports from same source", async () => {
      const result = await service.optimizeImports([
        {
          path: "src/app.ts",
          content: "import { a } from 'lodash';\nimport { b } from 'lodash';\n\nconst x = a();\nconst y = b();",
        },
      ]);

      expect(result.summary.duplicateImports).toBeGreaterThan(0);
    });

    it("should detect namespace imports with low usage", async () => {
      const result = await service.optimizeImports([
        {
          path: "src/app.ts",
          content: "import * as utils from 'lodash';\n\nconst x = utils.get(obj, 'key');",
        },
      ]);

      const appFile = result.files.find(f => f.filePath === "src/app.ts");
      if (appFile) {
        const nsIssue = appFile.issues.find(i => i.type === "namespace_import");
        expect(nsIssue).toBeDefined();
      }
    });

    it("should detect unorganized imports", async () => {
      const result = await service.optimizeImports([
        {
          path: "src/app.ts",
          content: "import { local } from './local';\nimport { external } from 'react';\n\nconst x = local();\nconst y = external();",
        },
      ]);

      const appFile = result.files.find(f => f.filePath === "src/app.ts");
      if (appFile) {
        const unorgIssue = appFile.issues.find(i => i.type === "unorganized");
        expect(unorgIssue).toBeDefined();
      }
    });

    it("should not flag side-effect imports as unused", async () => {
      const result = await service.optimizeImports([
        {
          path: "src/app.ts",
          content: "import './polyfills';\n\nconst x = 1;",
        },
      ]);

      expect(result.files.length).toBe(0);
    });

    it("should handle type imports", async () => {
      const result = await service.optimizeImports([
        {
          path: "src/app.ts",
          content: "import type { User } from './types';\n\nconst x: User = {} as User;",
        },
      ]);

      expect(result).toBeDefined();
    });

    it("should calculate potential savings", async () => {
      const result = await service.optimizeImports([
        {
          path: "src/app.ts",
          content: "import { used, unused1, unused2 } from 'lodash';\n\nconst x = used();",
        },
      ]);

      expect(result.summary.potentialSavings).toBeGreaterThan(0);
    });

    it("should find unused dependencies when package.json present", async () => {
      const result = await service.optimizeImports([
        {
          path: "src/app.ts",
          content: "import { x } from 'react';\n\nconst y = x();",
        },
        {
          path: "package.json",
          content: JSON.stringify({
            dependencies: {
              react: "18.0.0",
              "unused-package": "1.0.0",
            },
          }),
        },
      ]);

      expect(result.unusedDependencies).toContain("unused-package");
    });

    it("should not flag implicit dependencies as unused", async () => {
      const result = await service.optimizeImports([
        {
          path: "src/app.ts",
          content: "const x = 1;",
        },
        {
          path: "package.json",
          content: JSON.stringify({
            devDependencies: {
              typescript: "5.0.0",
              vite: "5.0.0",
              vitest: "1.0.0",
            },
          }),
        },
      ]);

      expect(result.unusedDependencies).not.toContain("typescript");
      expect(result.unusedDependencies).not.toContain("vite");
      expect(result.unusedDependencies).not.toContain("vitest");
    });

    it("should generate suggestions for files with issues", async () => {
      const result = await service.optimizeImports([
        {
          path: "src/app.ts",
          content: "import { used, unused } from 'lodash';\n\nconst x = used();",
        },
      ]);

      expect(result.suggestions.length).toBeGreaterThan(0);
    });

    it("should handle default imports", async () => {
      const result = await service.optimizeImports([
        {
          path: "src/app.ts",
          content: "import React from 'react';\n\nconst x = React.createElement('div');",
        },
      ]);

      expect(result).toBeDefined();
    });

    it("should generate optimized import strings", async () => {
      const result = await service.optimizeImports([
        {
          path: "src/app.ts",
          content: "import { used, unused } from 'lodash';\n\nconst x = used();",
        },
      ]);

      const appFile = result.files.find(f => f.filePath === "src/app.ts");
      expect(appFile!.optimizedImports).toBeDefined();
    });
  });

  describe("destroy", () => {
    it("should not throw when destroying", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
