import { describe, it, expect, vi } from "vitest";
import { validateCode } from "../validation";

vi.mock("../../enhanced-analysis.service", () => ({
  enhancedAnalysisService: {
    analyzeCode: vi.fn(),
  },
}));

import { enhancedAnalysisService } from "../../enhanced-analysis.service";

function mockAnalysis(overrides: Partial<{ issues: any[]; securityFindings: any[]; score: number }> = {}) {
  vi.mocked(enhancedAnalysisService.analyzeCode).mockReturnValue({
    issues: [],
    securityFindings: [],
    score: 80,
    ...overrides,
  } as any);
}

describe("validateCode", () => {
  it("returns valid for well-formed code with export", () => {
    mockAnalysis();
    const code = `export default function App() {\n  return <div>Hello</div>;\n}`;
    const result = validateCode(code);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.analysisScore).toBe(80);
  });

  it("reports critical analysis issues as errors", () => {
    mockAnalysis({
      issues: [{ severity: "critical", type: "syntax-error", message: "Unexpected token" }],
    });
    const code = `export default function App() {}`;
    const result = validateCode(code);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("syntax-error"))).toBe(true);
  });

  it("reports high severity analysis issues as errors", () => {
    mockAnalysis({
      issues: [{ severity: "high", type: "type-error", message: "Type mismatch" }],
    });
    const code = `export default function App() {}`;
    const result = validateCode(code);
    expect(result.errors.some((e) => e.includes("type-error"))).toBe(true);
  });

  it("ignores medium and low severity analysis issues", () => {
    mockAnalysis({
      issues: [
        { severity: "medium", type: "style", message: "Style issue" },
        { severity: "low", type: "naming", message: "Naming convention" },
      ],
    });
    const code = `export default function App() {}`;
    const result = validateCode(code);
    expect(result.errors.filter((e) => e.includes("style") || e.includes("naming"))).toHaveLength(0);
  });

  it("reports critical security findings", () => {
    mockAnalysis({
      securityFindings: [{ severity: "critical", description: "SQL injection vulnerability" }],
    });
    const code = `export default function App() {}`;
    const result = validateCode(code);
    expect(result.errors.some((e) => e.includes("SECURITY") && e.includes("SQL injection"))).toBe(true);
  });

  it("reports high severity security findings", () => {
    mockAnalysis({
      securityFindings: [{ severity: "high", description: "XSS vulnerability" }],
    });
    const code = `export default function App() {}`;
    const result = validateCode(code);
    expect(result.errors.some((e) => e.includes("SECURITY"))).toBe(true);
  });

  it("detects mismatched braces", () => {
    mockAnalysis();
    const code = `export default function App() {\n  if (true) {\n    return <div>Hello</div>;\n}`;
    const result = validateCode(code);
    expect(result.errors.some((e) => e.includes("Mismatched braces"))).toBe(true);
  });

  it("detects mismatched parentheses", () => {
    mockAnalysis();
    const code = `export default function App() {\n  return ((<div>Hello</div>);\n}`;
    const result = validateCode(code);
    expect(result.errors.some((e) => e.includes("Mismatched parentheses"))).toBe(true);
  });

  it("detects truncated code ending with comma", () => {
    mockAnalysis();
    const code = `export default function App() {\n  const x = 1,`;
    const result = validateCode(code);
    expect(result.errors.some((e) => e.includes("truncated"))).toBe(true);
  });

  it("detects truncated code ending with open paren", () => {
    mockAnalysis();
    const code = `export default function App(`;
    const result = validateCode(code);
    expect(result.errors.some((e) => e.includes("truncated"))).toBe(true);
  });

  it("detects truncated code ending with open brace", () => {
    mockAnalysis();
    const code = `export default function App() {`;
    const result = validateCode(code);
    expect(result.errors.some((e) => e.includes("truncated"))).toBe(true);
  });

  it("detects missing export or render call", () => {
    mockAnalysis();
    const code = `function App() {\n  return <div>Hello</div>;\n}`;
    const result = validateCode(code);
    expect(result.errors.some((e) => e.includes("Missing export or render call"))).toBe(true);
  });

  it("does not flag code with ReactDOM", () => {
    mockAnalysis();
    const code = `function App() {\n  return <div>Hello</div>;\n}\nReactDOM.render(<App />, root);`;
    const result = validateCode(code);
    expect(result.errors.filter((e) => e.includes("Missing export or render call"))).toHaveLength(0);
  });

  it("passes analysis score through", () => {
    mockAnalysis({ score: 95 });
    const code = `export default function App() {}`;
    const result = validateCode(code);
    expect(result.analysisScore).toBe(95);
  });
});
