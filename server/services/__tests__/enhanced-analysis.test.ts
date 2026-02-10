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

import { enhancedAnalysisService } from "../enhanced-analysis.service";

describe("EnhancedAnalysisService", () => {
  describe("analyzeCode", () => {
    it("returns a valid analysis result for clean code", () => {
      const code = `const greet = (name: string) => { return "hello " + name; }`;
      const result = enhancedAnalysisService.analyzeCode(code, "test.ts");
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
      expect(["A", "B", "C", "D", "F"]).toContain(result.grade);
      expect(result.metrics).toBeDefined();
      expect(result.metrics.linesOfCode).toBeGreaterThan(0);
    });

    it("detects eval usage as security issue", () => {
      const code = `const x = eval("1+1");`;
      const result = enhancedAnalysisService.analyzeCode(code, "test.ts");
      expect(result.securityFindings.length).toBeGreaterThan(0);
      expect(result.securityFindings.some(f => f.type === "injection")).toBe(true);
    });

    it("detects dangerouslySetInnerHTML without DOMPurify", () => {
      const code = `const el = <div dangerouslySetInnerHTML={{__html: data}} />;`;
      const result = enhancedAnalysisService.analyzeCode(code, "test.tsx");
      expect(result.securityFindings.some(f => f.type === "xss")).toBe(true);
    });

    it("detects empty catch blocks", () => {
      const code = `try { foo(); } catch(e) {}`;
      const result = enhancedAnalysisService.analyzeCode(code, "test.ts");
      expect(result.issues.some(i => i.id === "error-empty-catch")).toBe(true);
    });

    it("detects promise error swallowing", () => {
      const code = `fetch("/api").catch(() => {})`;
      const result = enhancedAnalysisService.analyzeCode(code, "test.ts");
      expect(result.issues.some(i => i.id === "error-promise-swallow")).toBe(true);
    });

    it("detects large files", () => {
      const lines = Array(350).fill("const x = 1;").join("\n");
      const result = enhancedAnalysisService.analyzeCode(lines, "test.ts");
      expect(result.issues.some(i => i.id === "structure-file-size")).toBe(true);
    });

    it("detects many imports", () => {
      const imports = Array(20).fill(null).map((_, i) => `import mod${i} from './mod${i}';`).join("\n");
      const result = enhancedAnalysisService.analyzeCode(imports, "test.ts");
      expect(result.issues.some(i => i.id === "structure-imports")).toBe(true);
    });

    it("detects multiple any types as best practice violation", () => {
      const code = `const a: any = 1;\nconst b: any = 2;\nconst c: any = 3;\nconst d: any = 4;`;
      const result = enhancedAnalysisService.analyzeCode(code, "test.ts");
      expect(result.bestPracticeViolations.some(v => v.category === "typescript")).toBe(true);
    });

    it("detects NaN comparison", () => {
      const code = `if (x === NaN) { console.log("nan"); }`;
      const result = enhancedAnalysisService.analyzeCode(code, "test.ts");
      expect(result.issues.some(i => i.id === "logic-comparison")).toBe(true);
    });

    it("calculates metrics correctly", () => {
      const code = `function foo() {\n  if (true) {\n    return 1;\n  }\n  return 0;\n}`;
      const result = enhancedAnalysisService.analyzeCode(code, "test.ts");
      expect(result.metrics.cyclomaticComplexity).toBeGreaterThan(0);
      expect(result.metrics.maintainabilityIndex).toBeGreaterThanOrEqual(0);
      expect(result.metrics.linesOfCode).toBeGreaterThan(0);
    });

    it("detects multiple components in tsx file", () => {
      const code = `function Comp1() {}\nfunction Comp2() {}\nfunction Comp3() {}\nfunction Comp4() {}`;
      const result = enhancedAnalysisService.analyzeCode(code, "test.tsx");
      expect(result.issues.some(i => i.id === "structure-components")).toBe(true);
    });
  });

  describe("scoreToGrade mapping", () => {
    it("grade A for score >= 90", () => {
      const code = `const x = 1;`;
      const result = enhancedAnalysisService.analyzeCode(code, "test.ts");
      if (result.score >= 90) expect(result.grade).toBe("A");
    });
  });

  describe("generateReport", () => {
    it("generates a markdown report", () => {
      const code = `eval("bad"); const a: any = 1;`;
      const result = enhancedAnalysisService.analyzeCode(code, "test.ts");
      const report = enhancedAnalysisService.generateReport(result);
      expect(report).toContain("# Code Analysis Report");
      expect(report).toContain("Score:");
      expect(report).toContain("Metrics");
    });

    it("includes security findings in report", () => {
      const code = `eval("bad");`;
      const result = enhancedAnalysisService.analyzeCode(code, "test.ts");
      const report = enhancedAnalysisService.generateReport(result);
      expect(report).toContain("Security Findings");
    });

    it("includes suggestions in report when present", () => {
      const code = `try { foo(); } catch(e) {}`;
      const result = enhancedAnalysisService.analyzeCode(code, "test.ts");
      if (result.suggestions.length > 0) {
        const report = enhancedAnalysisService.generateReport(result);
        expect(report).toContain("Suggestions");
      }
    });
  });

  describe("destroy", () => {
    it("calls destroy without error", () => {
      expect(() => enhancedAnalysisService.destroy()).not.toThrow();
    });
  });
});
