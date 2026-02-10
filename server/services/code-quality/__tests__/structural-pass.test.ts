import { describe, it, expect } from "vitest";
import { runStructuralIntegrity } from "../structural-pass";

describe("runStructuralIntegrity", () => {
  it("returns no issues for balanced code", () => {
    const code = `function hello() {\n  const x = [1, 2, 3];\n  return (x);\n}`;
    const result = runStructuralIntegrity(code);
    expect(result.issues.filter((i) => i.severity === "error")).toHaveLength(0);
  });

  it("detects and fixes unclosed braces", () => {
    const code = `function hello() {\n  const x = 1;`;
    const result = runStructuralIntegrity(code);
    expect(result.issues.some((i) => i.type === "unclosed-brace")).toBe(true);
    expect(result.code).toContain("}");
  });

  it("detects and fixes unclosed parentheses", () => {
    const code = `const x = (1 + 2;`;
    const result = runStructuralIntegrity(code);
    expect(result.issues.some((i) => i.type === "unclosed-parenthesis")).toBe(true);
    expect(result.code.match(/\)/g)?.length).toBeGreaterThan(0);
  });

  it("detects and fixes unclosed brackets", () => {
    const code = `const arr = [1, 2, 3;`;
    const result = runStructuralIntegrity(code);
    expect(result.issues.some((i) => i.type === "unclosed-bracket")).toBe(true);
    expect(result.code).toContain("]");
  });

  it("detects unmatched closing braces", () => {
    const code = `const x = 1;\n}`;
    const result = runStructuralIntegrity(code);
    expect(result.issues.some((i) => i.type === "unmatched-closing-brace")).toBe(true);
  });

  it("ignores brackets inside strings", () => {
    const code = `const x = "{ [ ( test";\nconst y = 1;`;
    const result = runStructuralIntegrity(code);
    expect(result.issues.filter((i) => i.type.startsWith("unclosed"))).toHaveLength(0);
  });

  it("ignores brackets inside comments", () => {
    const code = `// { [ (\nconst x = 1;`;
    const result = runStructuralIntegrity(code);
    expect(result.issues.filter((i) => i.type.startsWith("unclosed"))).toHaveLength(0);
  });

  it("ignores brackets inside multi-line comments", () => {
    const code = `/* { [ ( */\nconst x = 1;`;
    const result = runStructuralIntegrity(code);
    expect(result.issues.filter((i) => i.type.startsWith("unclosed"))).toHaveLength(0);
  });

  it("ignores brackets inside template literals", () => {
    const code = "const x = `{ [ (`;\nconst y = 1;";
    const result = runStructuralIntegrity(code);
    expect(result.issues.filter((i) => i.type.startsWith("unclosed"))).toHaveLength(0);
  });

  it("detects and fixes unclosed string literals", () => {
    const code = `const x = "hello;\nconst y = 1;`;
    const result = runStructuralIntegrity(code);
    expect(result.issues.some((i) => i.type === "unclosed-string")).toBe(true);
  });

  it("detects truncated code ending with comma", () => {
    const code = `a: 1,`;
    const result = runStructuralIntegrity(code);
    expect(result.issues.some((i) => i.type === "truncated-code")).toBe(true);
  });

  it("detects truncated code ending with arrow", () => {
    const code = `const fn = () =>`;
    const result = runStructuralIntegrity(code);
    expect(result.issues.some((i) => i.type === "truncated-code")).toBe(true);
  });

  it("detects truncated code ending with assignment", () => {
    const code = `const x =`;
    const result = runStructuralIntegrity(code);
    expect(result.issues.some((i) => i.type === "truncated-code")).toBe(true);
  });

  it("adds closing braces for unclosed function bodies", () => {
    const code = `function hello() {\n  if (true) {\n    const x = 1;`;
    const result = runStructuralIntegrity(code);
    expect(result.issues.some((i) => i.type === "unclosed-brace")).toBe(true);
    const closingBraces = (result.code.match(/\}/g) || []).length;
    expect(closingBraces).toBeGreaterThanOrEqual(2);
  });

  it("fixes missing semicolons on simple const assignments", () => {
    const code = `const x = 1\nconst y = 2`;
    const result = runStructuralIntegrity(code);
    expect(result.issues.some((i) => i.type === "missing-semicolon")).toBe(true);
  });
});
