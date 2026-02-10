import { describe, it, expect } from "vitest";
import { runCommonLLMMistakes } from "../llm-cleanup-pass";

describe("runCommonLLMMistakes", () => {
  it("returns unchanged code when no issues exist", () => {
    const code = `const x = 1;\nconst y = 2;`;
    const result = runCommonLLMMistakes(code);
    expect(result.code).toBe(code);
    expect(result.issues).toHaveLength(0);
  });

  it("removes markdown code block markers", () => {
    const code = "```javascript\nconst x = 1;\n```";
    const result = runCommonLLMMistakes(code);
    expect(result.code).not.toContain("```");
    expect(result.code).toContain("const x = 1;");
    expect(result.issues.some((i) => i.type === "markdown-artifacts")).toBe(true);
  });

  it("removes tsx code block markers", () => {
    const code = "```tsx\nconst App = () => <div />;\n```";
    const result = runCommonLLMMistakes(code);
    expect(result.code).not.toContain("```");
  });

  it("removes LLM preamble text starting with Here's", () => {
    const code = "Here's the updated code:\nconst x = 1;";
    const result = runCommonLLMMistakes(code);
    expect(result.code).toBe("const x = 1;");
    expect(result.issues.some((i) => i.type === "llm-preamble")).toBe(true);
  });

  it("removes LLM preamble text starting with Sure", () => {
    const code = "Sure! Here's your code:\nconst x = 1;";
    const result = runCommonLLMMistakes(code);
    expect(result.code).toBe("const x = 1;");
  });

  it("removes LLM preamble text starting with Certainly", () => {
    const code = "Certainly!\nconst x = 1;";
    const result = runCommonLLMMistakes(code);
    expect(result.code).toBe("const x = 1;");
  });

  it("removes LLM suffix text", () => {
    const code = "const x = 1;\nThis code will handle all edge cases.";
    const result = runCommonLLMMistakes(code);
    expect(result.code).toBe("const x = 1;");
    expect(result.issues.some((i) => i.type === "llm-suffix")).toBe(true);
  });

  it("fixes duplicate function declarations by keeping last", () => {
    const code = `function hello() {\n  return 1;\n}\nfunction hello() {\n  return 2;\n}`;
    const result = runCommonLLMMistakes(code);
    expect(result.issues.some((i) => i.type === "duplicate-function")).toBe(true);
  });

  it("fixes const redeclaration by changing earlier to let", () => {
    const code = `const x = 1;\nconst x = 2;`;
    const result = runCommonLLMMistakes(code);
    expect(result.code).toContain("let x = 1;");
    expect(result.code).toContain("const x = 2;");
    expect(result.issues.some((i) => i.type === "const-redeclaration")).toBe(true);
  });

  it("detects incomplete ternary expressions", () => {
    const code = `const x = condition ? value1`;
    const result = runCommonLLMMistakes(code);
    expect(result.issues.some((i) => i.type === "incomplete-ternary")).toBe(true);
  });

  it("does not flag complete ternary expressions", () => {
    const code = `const x = condition ? value1 : value2;`;
    const result = runCommonLLMMistakes(code);
    expect(result.issues.filter((i) => i.type === "incomplete-ternary")).toHaveLength(0);
  });

  it("does not flag optional chaining as incomplete ternary", () => {
    const code = `const x = obj?.property;`;
    const result = runCommonLLMMistakes(code);
    expect(result.issues.filter((i) => i.type === "incomplete-ternary")).toHaveLength(0);
  });

  it("removes orphaned else blocks", () => {
    const code = `const x = 1;\nelse {\n  const y = 2;\n}`;
    const result = runCommonLLMMistakes(code);
    expect(result.issues.some((i) => i.type === "orphaned-else")).toBe(true);
    expect(result.code).not.toContain("else {");
  });

  it("keeps else blocks that have matching if on previous line", () => {
    const code = `if (true) {\n  doStuff();\n}\nelse {\n  doOther();\n}`;
    const result = runCommonLLMMistakes(code);
    expect(result.issues.filter((i) => i.type === "orphaned-else")).toHaveLength(0);
  });

  it("removes duplicate adjacent lines", () => {
    const code = `console.log('this is a long duplicate line');\nconsole.log('this is a long duplicate line');\nconst y = 2;`;
    const result = runCommonLLMMistakes(code);
    expect(result.issues.some((i) => i.type === "duplicate-adjacent-lines")).toBe(true);
  });

  it("does not remove short duplicate lines", () => {
    const code = `}\n}\nconst x = 1;`;
    const result = runCommonLLMMistakes(code);
    expect(result.code).toBe(code);
  });

  it("fixes mixed React hook styles (import + React.hook)", () => {
    const code = `import { useState } from 'react';\nconst [x, setX] = useState(0);\nReact.useEffect(() => {}, []);`;
    const result = runCommonLLMMistakes(code);
    expect(result.code).not.toContain("React.useEffect");
    expect(result.code).toContain("useEffect");
    expect(result.issues.some((i) => i.type === "mixed-hook-styles")).toBe(true);
  });

  it("converts React.hook style when no import destructuring exists", () => {
    const code = `React.useState(0);\nReact.useEffect(() => {}, []);`;
    const result = runCommonLLMMistakes(code);
    expect(result.code).toContain("import {");
    expect(result.code).not.toContain("React.useState");
    expect(result.issues.some((i) => i.type === "react-dot-hooks")).toBe(true);
  });

  it("removes stray semicolons after operators", () => {
    const code = `const x = a &&;\nb;`;
    const result = runCommonLLMMistakes(code);
    expect(result.issues.some((i) => i.type === "stray-operator-semicolons")).toBe(true);
  });

  it("removes JSX script tags", () => {
    const code = `const App = () => <div>\n<script src="test.js"></script>\nHello\n</div>;`;
    const result = runCommonLLMMistakes(code);
    expect(result.issues.some((i) => i.type === "jsx-script-tags")).toBe(true);
    expect(result.code).not.toContain("<script");
  });

  it("removes self-closing script tags", () => {
    const code = `<script src="test.js" />\nconst x = 1;`;
    const result = runCommonLLMMistakes(code);
    expect(result.code).not.toContain("<script");
  });
});
