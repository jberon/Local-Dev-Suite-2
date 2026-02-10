import { describe, it, expect } from "vitest";
import { runCodeCompleteness } from "../completeness-pass";

describe("runCodeCompleteness", () => {
  it("returns no issues for clean code", () => {
    const code = `export default function App() {\n  return <div>Hello</div>;\n}`;
    const result = runCodeCompleteness(code);
    expect(result.issues).toHaveLength(0);
    expect(result.code).toBe(code);
  });

  it("does not modify the code (read-only pass)", () => {
    const code = `// TODO: fix this\nconst x = 1;`;
    const result = runCodeCompleteness(code);
    expect(result.code).toBe(code);
  });

  it("detects TODO comments", () => {
    const code = `// TODO: implement this\nconst x = 1;`;
    const result = runCodeCompleteness(code);
    expect(result.issues.some((i) => i.type === "placeholder-code" && i.message.includes("TODO"))).toBe(true);
  });

  it("detects FIXME comments", () => {
    const code = `// FIXME: broken\nconst x = 1;`;
    const result = runCodeCompleteness(code);
    expect(result.issues.some((i) => i.type === "placeholder-code" && i.message.includes("FIXME"))).toBe(true);
  });

  it("detects HACK comments", () => {
    const code = `// HACK: workaround\nconst x = 1;`;
    const result = runCodeCompleteness(code);
    expect(result.issues.some((i) => i.type === "placeholder-code" && i.message.includes("HACK"))).toBe(true);
  });

  it("detects implement placeholder comments", () => {
    const code = `/* implement */\nconst x = 1;`;
    const result = runCodeCompleteness(code);
    expect(result.issues.some((i) => i.type === "placeholder-code")).toBe(true);
  });

  it("detects ellipsis placeholder comments", () => {
    const code = `// ...\nconst x = 1;`;
    const result = runCodeCompleteness(code);
    expect(result.issues.some((i) => i.type === "placeholder-code" && i.message.includes("Ellipsis"))).toBe(true);
  });

  it("detects not implemented error throws", () => {
    const code = `throw new Error("not implemented");`;
    const result = runCodeCompleteness(code);
    expect(result.issues.some((i) => i.type === "placeholder-code")).toBe(true);
  });

  it("detects rest of code placeholder comments", () => {
    const code = `// rest of the code\nconst x = 1;`;
    const result = runCodeCompleteness(code);
    expect(result.issues.some((i) => i.type === "placeholder-code")).toBe(true);
  });

  it("detects arrow component returning null with hooks", () => {
    const code = `const MyWidget = () => {\n  let [x, setX] = useState(0);\n  return null;\n}\n\nfunction Other() {\n  return <div />;\n}\n`;
    const result = runCodeCompleteness(code);
    expect(result.issues.some((i) => i.type === "null-return-component")).toBe(true);
  });

  it("detects undefined event handlers in JSX", () => {
    const code = `function App() {\n  return <button onClick={handleClick}>Click</button>;\n}`;
    const result = runCodeCompleteness(code);
    expect(result.issues.some((i) => i.type === "undefined-handler" && i.message.includes("handleClick"))).toBe(true);
  });

  it("does not flag defined event handlers", () => {
    const code = `function App() {\n  const handleClick = () => {};\n  return <button onClick={handleClick}>Click</button>;\n}`;
    const result = runCodeCompleteness(code);
    expect(result.issues.filter((i) => i.type === "undefined-handler")).toHaveLength(0);
  });

  it("ignores special keyword handlers like undefined and null", () => {
    const code = `function App() {\n  return <button onClick={undefined}>Click</button>;\n}`;
    const result = runCodeCompleteness(code);
    expect(result.issues.filter((i) => i.type === "undefined-handler")).toHaveLength(0);
  });

  it("detects undeclared state variables in JSX", () => {
    const code = `function App() {\n  return (\n    <div>{unknownVariable}</div>\n  );\n}`;
    const result = runCodeCompleteness(code);
    expect(result.issues.some((i) => i.type === "undeclared-state-variable")).toBe(true);
  });

  it("does not flag declared variables in JSX", () => {
    const code = `function App() {\n  const count = 0;\n  return (\n    <div>{count}</div>\n  );\n}`;
    const result = runCodeCompleteness(code);
    expect(result.issues.filter((i) => i.type === "undeclared-state-variable" && i.message.includes("count"))).toHaveLength(0);
  });

  it("does not flag global variables in JSX", () => {
    const code = `function App() {\n  return (\n    <div>{console}</div>\n  );\n}`;
    const result = runCodeCompleteness(code);
    expect(result.issues.filter((i) => i.type === "undeclared-state-variable" && i.message.includes("console"))).toHaveLength(0);
  });

  it("reports correct line numbers for placeholder issues", () => {
    const code = `const a = 1;\n// TODO: fix\nconst b = 2;`;
    const result = runCodeCompleteness(code);
    const todoIssue = result.issues.find((i) => i.message.includes("TODO"));
    expect(todoIssue?.line).toBe(2);
  });
});
