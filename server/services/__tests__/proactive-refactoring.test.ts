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

import { proactiveRefactoringService } from "../proactive-refactoring.service";

describe("ProactiveRefactoringService", () => {
  const service = proactiveRefactoringService;

  describe("getInstance", () => {
    it("should return a valid instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("analyzeForRefactoring", () => {
    it("should return empty results for empty files array", () => {
      const result = service.analyzeForRefactoring([]);
      expect(result.opportunities).toEqual([]);
      expect(result.fileMetrics.size).toBe(0);
      expect(result.overallHealth).toBe(100);
      expect(result.prioritizedActions).toEqual([]);
    });

    it("should skip non-code files", () => {
      const result = service.analyzeForRefactoring([
        { path: "README.md", content: "# Hello" },
        { path: "package.json", content: "{}" },
        { path: "image.png", content: "" },
      ]);
      expect(result.fileMetrics.size).toBe(0);
    });

    it("should analyze .ts files", () => {
      const result = service.analyzeForRefactoring([
        { path: "src/index.ts", content: "const x = 1;\nexport default x;" },
      ]);
      expect(result.fileMetrics.has("src/index.ts")).toBe(true);
    });

    it("should analyze .tsx files", () => {
      const result = service.analyzeForRefactoring([
        { path: "src/App.tsx", content: "export function App() { return null; }" },
      ]);
      expect(result.fileMetrics.has("src/App.tsx")).toBe(true);
    });

    it("should analyze .js files", () => {
      const result = service.analyzeForRefactoring([
        { path: "src/utils.js", content: "const x = 1;" },
      ]);
      expect(result.fileMetrics.has("src/utils.js")).toBe(true);
    });

    it("should detect high cyclomatic complexity", () => {
      const complexCode = Array(15)
        .fill("if (x) { y(); }")
        .join("\n");

      const result = service.analyzeForRefactoring([
        { path: "src/complex.ts", content: complexCode },
      ]);

      const extractFn = result.opportunities.find(o => o.type === "extract-function");
      expect(extractFn).toBeDefined();
    });

    it("should detect large files", () => {
      const longCode = Array(400)
        .fill("const x = 1;")
        .join("\n");

      const result = service.analyzeForRefactoring([
        { path: "src/large.ts", content: longCode },
      ]);

      const splitFile = result.opportunities.find(o => o.type === "split-file");
      expect(splitFile).toBeDefined();
      expect(splitFile!.severity).toBe("high");
    });

    it("should detect deep nesting", () => {
      const nested = "if (a) {\n  if (b) {\n    if (c) {\n      if (d) {\n        if (e) {\n          x();\n        }\n      }\n    }\n  }\n}";
      const result = service.analyzeForRefactoring([
        { path: "src/nested.ts", content: nested },
      ]);

      const reduceNesting = result.opportunities.find(o => o.type === "reduce-nesting");
      expect(reduceNesting).toBeDefined();
    });

    it("should detect complex conditionals", () => {
      const code = "if (a && b && c && d) { x(); }";
      const result = service.analyzeForRefactoring([
        { path: "src/conditional.ts", content: code },
      ]);

      const simplify = result.opportunities.find(o => o.type === "simplify-conditional");
      expect(simplify).toBeDefined();
    });

    it("should detect nested ternaries", () => {
      const code = "const x = a ? b ? c : d : e;";
      const result = service.analyzeForRefactoring([
        { path: "src/ternary.ts", content: code },
      ]);

      const simplify = result.opportunities.find(o => o.type === "simplify-conditional");
      expect(simplify).toBeDefined();
    });

    it("should detect single-letter variable names", () => {
      const code = "const a = 1;\nconst b = 2;\nconst c = 3;\nconst d = 4;";
      const result = service.analyzeForRefactoring([
        { path: "src/naming.ts", content: code },
      ]);

      const naming = result.opportunities.find(o => o.type === "improve-naming");
      expect(naming).toBeDefined();
    });

    it("should detect generic variable names", () => {
      const code = "const data = 1;\nconst temp = 2;\nconst value = 3;";
      const result = service.analyzeForRefactoring([
        { path: "src/generic.ts", content: code },
      ]);

      const naming = result.opportunities.find(o => o.type === "improve-naming");
      expect(naming).toBeDefined();
    });

    it("should sort opportunities by severity", () => {
      const longCode = Array(400).fill("if (x) { y(); }").join("\n");
      const result = service.analyzeForRefactoring([
        { path: "src/big.ts", content: longCode },
      ]);

      if (result.opportunities.length > 1) {
        const severityOrder = { high: 0, medium: 1, low: 2 };
        for (let i = 1; i < result.opportunities.length; i++) {
          expect(
            severityOrder[result.opportunities[i - 1].severity]
          ).toBeLessThanOrEqual(
            severityOrder[result.opportunities[i].severity]
          );
        }
      }
    });

    it("should calculate overall health between 0 and 100", () => {
      const result = service.analyzeForRefactoring([
        { path: "src/clean.ts", content: "const x = 1;" },
      ]);
      expect(result.overallHealth).toBeGreaterThanOrEqual(0);
      expect(result.overallHealth).toBeLessThanOrEqual(100);
    });

    it("should return prioritized actions for high severity issues", () => {
      const longCode = Array(400).fill("if (x) { y(); }").join("\n");
      const result = service.analyzeForRefactoring([
        { path: "src/big.ts", content: longCode },
      ]);
      expect(Array.isArray(result.prioritizedActions)).toBe(true);
    });
  });

  describe("setThresholds", () => {
    it("should update thresholds", () => {
      service.setThresholds({ cyclomaticComplexity: 20 });
      const thresholds = service.getThresholds();
      expect(thresholds.cyclomaticComplexity).toBe(20);

      service.setThresholds({ cyclomaticComplexity: 10 });
    });

    it("should partially update thresholds", () => {
      const original = service.getThresholds();
      service.setThresholds({ fileLength: 500 });
      const updated = service.getThresholds();
      expect(updated.fileLength).toBe(500);
      expect(updated.nestingDepth).toBe(original.nestingDepth);

      service.setThresholds({ fileLength: 300 });
    });
  });

  describe("getThresholds", () => {
    it("should return a copy of thresholds", () => {
      const t1 = service.getThresholds();
      const t2 = service.getThresholds();
      expect(t1).toEqual(t2);
      expect(t1).not.toBe(t2);
    });
  });

  describe("destroy", () => {
    it("should not throw when destroying", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
