import { describe, it, expect, vi } from "vitest";

vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { codeVerifier } from "../agent-queue/code-verifier";

describe("CodeVerifier", () => {
  it("should pass valid JavaScript files", () => {
    const result = codeVerifier.verify([
      { path: "app.ts", content: "function hello() { return 'world'; }\nexport default hello;" },
    ]);
    expect(result.passed).toBe(true);
    expect(result.fileCount).toBe(1);
    expect(result.errors).toHaveLength(0);
  });

  it("should detect unmatched braces", () => {
    const result = codeVerifier.verify([
      { path: "bad.ts", content: "function hello() { return 'world';\n" },
    ]);
    expect(result.passed).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0].message).toContain("braces");
  });

  it("should detect unmatched parentheses", () => {
    const result = codeVerifier.verify([
      { path: "bad.ts", content: "console.log('hello'\n" },
    ]);
    expect(result.passed).toBe(false);
    expect(result.errors.some(e => e.message.includes("parentheses"))).toBe(true);
  });

  it("should validate JSON files", () => {
    const validResult = codeVerifier.verify([
      { path: "config.json", content: '{"key": "value"}' },
    ]);
    expect(validResult.passed).toBe(true);

    const invalidResult = codeVerifier.verify([
      { path: "bad.json", content: '{"key": }' },
    ]);
    expect(invalidResult.passed).toBe(false);
  });

  it("should warn about excessive console.log", () => {
    const content = Array(5).fill("console.log('test');").join("\n");
    const result = codeVerifier.verify([{ path: "debug.ts", content }]);
    expect(result.warnings.some(w => w.message.includes("console.log"))).toBe(true);
  });

  it("should warn about TODO/FIXME comments", () => {
    const result = codeVerifier.verify([
      { path: "wip.ts", content: "// TODO: fix this\nfunction x() { return 1; }" },
    ]);
    expect(result.warnings.some(w => w.message.includes("TODO"))).toBe(true);
  });

  it("should warn about empty files", () => {
    const result = codeVerifier.verify([
      { path: "empty.ts", content: "   " },
    ]);
    expect(result.warnings.some(w => w.message.includes("empty"))).toBe(true);
  });

  it("should handle multiple files", () => {
    const result = codeVerifier.verify([
      { path: "a.ts", content: "export const a = 1;" },
      { path: "b.ts", content: "export const b = 2;" },
      { path: "c.json", content: '{"valid": true}' },
    ]);
    expect(result.passed).toBe(true);
    expect(result.fileCount).toBe(3);
  });
});
