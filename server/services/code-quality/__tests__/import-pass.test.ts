import { describe, it, expect } from "vitest";
import { runImportDependencyResolution } from "../import-pass";

describe("runImportDependencyResolution", () => {
  it("returns unchanged code when no issues exist", () => {
    const code = `import { useState } from 'react';\nconst App = () => { const [x, setX] = useState(0); return <div>{x}</div>; };`;
    const result = runImportDependencyResolution(code);
    expect(result.code).toContain("useState");
    expect(result.issues.every((i) => i.type !== "unused-import")).toBe(true);
  });

  it("removes fully unused default imports", () => {
    const code = `import lodash from 'lodash';\nconst x = 1;`;
    const result = runImportDependencyResolution(code);
    expect(result.code).not.toContain("import lodash");
    expect(result.issues.some((i) => i.type === "unused-import")).toBe(true);
  });

  it("removes fully unused named imports", () => {
    const code = `import { foo, bar } from 'utils';\nconst x = 1;`;
    const result = runImportDependencyResolution(code);
    expect(result.code).not.toContain("import { foo");
    expect(result.issues.some((i) => i.type === "unused-import")).toBe(true);
  });

  it("keeps imports that are used in the code", () => {
    const code = `import { helper } from 'utils';\nhelper();`;
    const result = runImportDependencyResolution(code);
    expect(result.code).toContain("import { helper }");
    expect(result.issues.filter((i) => i.type === "unused-import")).toHaveLength(0);
  });

  it("never removes React default import", () => {
    const code = `import React from 'react';\nconst x = 1;`;
    const result = runImportDependencyResolution(code);
    expect(result.code).toContain("import React");
  });

  it("handles aliased imports correctly", () => {
    const code = `import { foo as bar } from 'utils';\nbar();`;
    const result = runImportDependencyResolution(code);
    expect(result.code).toContain("import { foo as bar }");
  });

  it("detects used but not imported React", () => {
    const code = `const el = React.createElement('div');`;
    const result = runImportDependencyResolution(code);
    expect(result.issues.some((i) => i.type === "used-not-imported" && i.message.includes("React"))).toBe(true);
  });

  it("detects used but not imported ReactDOM", () => {
    const code = `ReactDOM.render(<App />, document.getElementById('root'));`;
    const result = runImportDependencyResolution(code);
    expect(result.issues.some((i) => i.type === "used-not-imported" && i.message.includes("ReactDOM"))).toBe(true);
  });

  it("detects used but not imported createRoot", () => {
    const code = `const root = createRoot(document.getElementById('root'));`;
    const result = runImportDependencyResolution(code);
    expect(result.issues.some((i) => i.type === "used-not-imported" && i.message.includes("createRoot"))).toBe(true);
  });

  it("does not flag already destructured imports", () => {
    const code = `import { createRoot } from 'react-dom/client';\nconst root = createRoot(document.getElementById('root'));`;
    const result = runImportDependencyResolution(code);
    expect(result.issues.filter((i) => i.type === "used-not-imported")).toHaveLength(0);
  });

  it("adds Tailwind CDN when Tailwind classes found in HTML with head tag", () => {
    const code = `<html><head></head><body><div class="flex items-center p-4">Hello</div></body></html>`;
    const result = runImportDependencyResolution(code);
    expect(result.code).toContain("cdn.tailwindcss.com");
    expect(result.issues.some((i) => i.type === "missing-tailwind" && i.fixed)).toBe(true);
  });

  it("reports missing Tailwind without head tag", () => {
    const code = `const App = () => <div className="flex items-center p-4">Hello</div>;`;
    const result = runImportDependencyResolution(code);
    expect(result.issues.some((i) => i.type === "missing-tailwind" && !i.fixed)).toBe(true);
  });

  it("does not flag Tailwind when already imported", () => {
    const code = `import 'tailwindcss';\nconst App = () => <div className="flex p-4">Hello</div>;`;
    const result = runImportDependencyResolution(code);
    expect(result.issues.filter((i) => i.type === "missing-tailwind")).toHaveLength(0);
  });

  it("collapses triple newlines after removing imports", () => {
    const code = `import unused from 'unused';\n\n\n\nconst x = 1;`;
    const result = runImportDependencyResolution(code);
    expect(result.code).not.toMatch(/\n{3,}/);
  });
});
