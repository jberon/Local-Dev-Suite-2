import { describe, it, expect } from "vitest";
import { runReactJsxPass } from "../react-jsx-pass";

describe("runReactJsxPass", () => {
  it("returns unchanged code for non-JSX content when isJsx is false", () => {
    const code = `const x = 1 + 2;`;
    const result = runReactJsxPass(code, false);
    expect(result.code).toBe(code);
    expect(result.issues).toHaveLength(0);
  });

  it("adds missing export default for unexported component", () => {
    const code = `function MyComponent() {\n  return (<div>Hello</div>);\n}`;
    const result = runReactJsxPass(code, true);
    expect(result.code).toContain("export default MyComponent");
    expect(result.issues.some((i) => i.type === "missing-export")).toBe(true);
  });

  it("does not add export if already exported", () => {
    const code = `export default function MyComponent() {\n  return (<div>Hello</div>);\n}`;
    const result = runReactJsxPass(code, true);
    expect(result.code.match(/export default/g)?.length).toBe(1);
  });

  it("does not add export if named export exists", () => {
    const code = `function MyComponent() {\n  return (<div>Hello</div>);\n}\nexport { MyComponent };`;
    const result = runReactJsxPass(code, true);
    expect(result.issues.filter((i) => i.type === "missing-export")).toHaveLength(0);
  });

  it("does not add export if module.exports exists", () => {
    const code = `function MyComponent() {\n  return (<div>Hello</div>);\n}\nmodule.exports = MyComponent;`;
    const result = runReactJsxPass(code, true);
    expect(result.issues.filter((i) => i.type === "missing-export")).toHaveLength(0);
  });

  it("adds missing React hook imports", () => {
    const code = `function App() {\n  const [x, setX] = useState(0);\n  useEffect(() => {}, []);\n  return <div>{x}</div>;\n}`;
    const result = runReactJsxPass(code, true);
    expect(result.code).toContain("import { useState, useEffect }");
    expect(result.issues.some((i) => i.type === "missing-react-imports")).toBe(true);
  });

  it("merges hooks into existing react import", () => {
    const code = `import { useRef } from 'react';\nfunction App() {\n  const ref = useRef(null);\n  const [x, setX] = useState(0);\n  return <div ref={ref}>{x}</div>;\n}`;
    const result = runReactJsxPass(code, true);
    expect(result.code).toContain("useState");
    expect(result.code).toContain("useRef");
    expect(result.code).toMatch(/import \{.*useRef.*useState.*\} from 'react'/);
  });

  it("adds hooks to existing React default import", () => {
    const code = `import React from 'react';\nfunction App() {\n  const [x, setX] = useState(0);\n  return <div>{x}</div>;\n}`;
    const result = runReactJsxPass(code, true);
    expect(result.code).toContain("import React, { useState }");
  });

  it("detects unclosed JSX tags", () => {
    const code = `function App() {\n  return (<div><span>Hello</div>);\n}`;
    const result = runReactJsxPass(code, true);
    expect(result.issues.some((i) => i.type === "unclosed-jsx-tag")).toBe(true);
  });

  it("does not flag self-closing JSX tags", () => {
    const code = `function App() {\n  return (<div><img src="test.png" /></div>);\n}`;
    const result = runReactJsxPass(code, true);
    expect(result.issues.filter((i) => i.type === "unclosed-jsx-tag" && i.message.includes("img"))).toHaveLength(0);
  });

  it("replaces class= with className= in JSX", () => {
    const code = `function App() {\n  return <div class="container">Hello</div>;\n}`;
    const result = runReactJsxPass(code, true);
    expect(result.code).toContain("className=");
    expect(result.issues.some((i) => i.type === "jsx-class-to-classname")).toBe(true);
  });

  it("replaces onclick with onClick in JSX", () => {
    const code = `function App() {\n  return <button onclick={handleClick}>Click</button>;\n}`;
    const result = runReactJsxPass(code, true);
    expect(result.code).toContain("onClick=");
  });

  it("replaces onchange with onChange in JSX", () => {
    const code = `function App() {\n  return <input onchange={handler} />;\n}`;
    const result = runReactJsxPass(code, true);
    expect(result.code).toContain("onChange=");
  });

  it("replaces tabindex with tabIndex in JSX", () => {
    const code = `function App() {\n  return <div tabindex="0">Focus</div>;\n}`;
    const result = runReactJsxPass(code, true);
    expect(result.code).toContain("tabIndex=");
  });

  it("adds render call for standalone component", () => {
    const code = `function App() {\n  return <div>Hello</div>;\n}`;
    const result = runReactJsxPass(code, true);
    expect(result.code).toContain("createRoot");
    expect(result.issues.some((i) => i.type === "missing-render-call")).toBe(true);
  });

  it("does not add render call when export exists", () => {
    const code = `export default function App() {\n  return <div>Hello</div>;\n}`;
    const result = runReactJsxPass(code, true);
    expect(result.issues.filter((i) => i.type === "missing-render-call")).toHaveLength(0);
  });
});
