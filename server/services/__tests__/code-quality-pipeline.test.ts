import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

vi.mock("../code-quality/structural-pass", () => ({
  runStructuralIntegrity: vi.fn((code: string) => ({ code, issues: [] })),
}));
vi.mock("../code-quality/react-jsx-pass", () => ({
  runReactJsxPass: vi.fn((code: string) => ({ code, issues: [] })),
}));
vi.mock("../code-quality/import-pass", () => ({
  runImportDependencyResolution: vi.fn((code: string) => ({ code, issues: [] })),
}));
vi.mock("../code-quality/completeness-pass", () => ({
  runCodeCompleteness: vi.fn((code: string) => ({ code, issues: [] })),
}));
vi.mock("../code-quality/llm-cleanup-pass", () => ({
  runCommonLLMMistakes: vi.fn((code: string) => ({ code, issues: [] })),
}));
vi.mock("../code-quality/ui-quality-pass", () => ({
  runUIQualityPass: vi.fn((code: string) => ({ code, issues: [] })),
}));

import { codeQualityPipelineService } from "../code-quality-pipeline.service";
import { runStructuralIntegrity } from "../code-quality/structural-pass";
import { runReactJsxPass } from "../code-quality/react-jsx-pass";
import { runImportDependencyResolution } from "../code-quality/import-pass";
import { runCodeCompleteness } from "../code-quality/completeness-pass";
import { runCommonLLMMistakes } from "../code-quality/llm-cleanup-pass";

describe("CodeQualityPipelineService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return singleton instance", () => {
    const instance = codeQualityPipelineService;
    expect(instance).toBeDefined();
  });

  it("should analyze code with no issues and return perfect score", async () => {
    const report = await codeQualityPipelineService.analyzeAndFix("const x = 1;");

    expect(report).toBeDefined();
    expect(report.totalIssuesFound).toBe(0);
    expect(report.totalIssuesFixed).toBe(0);
    expect(report.overallScore).toBe(100);
    expect(report.passResults).toHaveLength(7);
    expect(report.summary).toContain("No issues found");
    expect(report.originalCode).toBe("const x = 1;");
    expect(report.fixedCode).toBe("const x = 1;");
  });

  it("should run all seven passes in order", async () => {
    await codeQualityPipelineService.analyzeAndFix("const x = 1;");

    expect(runStructuralIntegrity).toHaveBeenCalledWith("const x = 1;");
    expect(runReactJsxPass).toHaveBeenCalled();
    expect(runImportDependencyResolution).toHaveBeenCalled();
    expect(runCodeCompleteness).toHaveBeenCalled();
    expect(runCommonLLMMistakes).toHaveBeenCalled();
  });

  it("should detect JSX language and pass isJsx=true to react pass", async () => {
    const jsxCode = '<Button className="test">Click</Button>';
    await codeQualityPipelineService.analyzeAndFix(jsxCode);

    expect(runReactJsxPass).toHaveBeenCalledWith(jsxCode, true);
  });

  it("should pass isJsx=false for plain javascript", async () => {
    const jsCode = "function add(a, b) { return a + b; }";
    await codeQualityPipelineService.analyzeAndFix(jsCode);

    expect(runReactJsxPass).toHaveBeenCalledWith(jsCode, false);
  });

  it("should respect explicit language option", async () => {
    const code = "const x = 1;";
    await codeQualityPipelineService.analyzeAndFix(code, { language: "tsx" });

    expect(runReactJsxPass).toHaveBeenCalledWith(code, true);
  });

  it("should handle issues found by passes", async () => {
    const issues = [
      { type: "missing_bracket", severity: "error" as const, message: "Missing }", fixed: true, line: 1 },
      { type: "unused_import", severity: "warning" as const, message: "Unused import", fixed: false, line: 2 },
    ];
    vi.mocked(runStructuralIntegrity).mockReturnValueOnce({ code: "fixed code", issues });

    const report = await codeQualityPipelineService.analyzeAndFix("broken code");

    expect(report.totalIssuesFound).toBe(2);
    expect(report.totalIssuesFixed).toBe(1);
    expect(report.autoFixable).toBe(1);
    expect(report.manualRequired).toBe(1);
    expect(report.overallScore).toBeLessThan(100);
  });

  it("should build correct summary with issues", async () => {
    const issues = [
      { type: "error1", severity: "error" as const, message: "Error", fixed: true, line: 1 },
    ];
    vi.mocked(runStructuralIntegrity).mockReturnValueOnce({ code: "code", issues });

    const report = await codeQualityPipelineService.analyzeAndFix("code");

    expect(report.summary).toContain("Found 1 issue(s)");
    expect(report.summary).toContain("auto-fixed 1");
  });

  it("should name pass results correctly", async () => {
    const report = await codeQualityPipelineService.analyzeAndFix("const x = 1;");

    const passNames = report.passResults.map(p => p.passName);
    expect(passNames).toEqual([
      "Structural Integrity",
      "React/JSX Specific",
      "Import/Dependency Resolution",
      "Code Completeness",
      "Common LLM Mistakes",
      "UI Quality",
      "Security",
    ]);
  });

  it("should calculate score deducting for unfixed errors", async () => {
    const issues = [
      { type: "err", severity: "error" as const, message: "Err", fixed: false, line: 1 },
      { type: "err2", severity: "error" as const, message: "Err2", fixed: false, line: 2 },
    ];
    vi.mocked(runStructuralIntegrity).mockReturnValueOnce({ code: "code", issues });

    const report = await codeQualityPipelineService.analyzeAndFix("code");

    expect(report.overallScore).toBe(90);
  });

  it("should track stats after analysis", async () => {
    const statsBefore = codeQualityPipelineService.getStats();
    const initialCount = statsBefore.totalAnalyzed;

    await codeQualityPipelineService.analyzeAndFix("const y = 2;");

    const statsAfter = codeQualityPipelineService.getStats();
    expect(statsAfter.totalAnalyzed).toBe(initialCount + 1);
  });

  it("should return default stats when no analyses done", () => {
    const stats = codeQualityPipelineService.getStats();
    expect(stats).toHaveProperty("totalAnalyzed");
    expect(stats).toHaveProperty("averageScore");
    expect(stats).toHaveProperty("commonIssues");
    expect(Array.isArray(stats.commonIssues)).toBe(true);
  });

  it("should clamp score to minimum 0", async () => {
    const issues = Array.from({ length: 30 }, (_, i) => ({
      type: `err_${i}`,
      severity: "error" as const,
      message: `Error ${i}`,
      fixed: false,
      line: i,
    }));
    vi.mocked(runStructuralIntegrity).mockReturnValueOnce({ code: "code", issues });

    const report = await codeQualityPipelineService.analyzeAndFix("code");

    expect(report.overallScore).toBeGreaterThanOrEqual(0);
  });

  it("should destroy and clear data", () => {
    expect(() => codeQualityPipelineService.destroy()).not.toThrow();
  });
});
