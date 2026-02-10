import { describe, it, expect } from "vitest";
import type { Issue, PassResult, QualityReport, AnalyzeOptions } from "../types";

describe("code-quality types", () => {
  it("module can be imported", async () => {
    const mod = await import("../types");
    expect(mod).toBeDefined();
  });

  it("Issue interface accepts valid objects", () => {
    const issue: Issue = {
      type: "syntax",
      severity: "error",
      message: "Missing semicolon",
      line: 10,
      fixed: false,
      fixDescription: "Added semicolon",
    };
    expect(issue.type).toBe("syntax");
    expect(issue.severity).toBe("error");
    expect(issue.fixed).toBe(false);
  });

  it("Issue interface works without optional fields", () => {
    const issue: Issue = {
      type: "lint",
      severity: "warning",
      message: "Unused variable",
      fixed: true,
    };
    expect(issue.line).toBeUndefined();
    expect(issue.fixDescription).toBeUndefined();
  });

  it("PassResult interface accepts valid objects", () => {
    const result: PassResult = {
      passName: "import-pass",
      issuesFound: [],
      issuesFixed: [],
      durationMs: 42,
    };
    expect(result.passName).toBe("import-pass");
    expect(result.durationMs).toBe(42);
  });

  it("QualityReport interface accepts valid objects", () => {
    const report: QualityReport = {
      passResults: [],
      originalCode: "const x = 1;",
      fixedCode: "const x = 1;",
      totalIssuesFound: 0,
      totalIssuesFixed: 0,
      autoFixable: 0,
      manualRequired: 0,
      overallScore: 100,
      summary: "All good",
    };
    expect(report.overallScore).toBe(100);
    expect(report.summary).toBe("All good");
  });

  it("AnalyzeOptions interface accepts valid objects", () => {
    const opts: AnalyzeOptions = {
      language: "typescript",
      isMultiFile: true,
    };
    expect(opts.language).toBe("typescript");
    expect(opts.isMultiFile).toBe(true);
  });

  it("AnalyzeOptions works without optional fields", () => {
    const opts: AnalyzeOptions = {};
    expect(opts.language).toBeUndefined();
    expect(opts.isMultiFile).toBeUndefined();
  });

  it("severity accepts all valid values", () => {
    const severities: Issue["severity"][] = ["error", "warning", "info"];
    severities.forEach((sev) => {
      const issue: Issue = { type: "test", severity: sev, message: "m", fixed: false };
      expect(issue.severity).toBe(sev);
    });
  });
});
