import { describe, it, expect } from "vitest";
import { parseMultiFileCode, hasMultiFileMarkers, mergeFileChanges, validateImportGraph, findEntryFile } from "../multi-file-parser";

describe("parseMultiFileCode", () => {
  it("parses bracket format [FILE: path]", () => {
    const code = `[FILE: src/App.tsx]
import Header from './components/Header';
export default function App() { return <Header />; }

[FILE: src/components/Header.tsx]
export default function Header() { return <h1>Hello</h1>; }`;

    const files = parseMultiFileCode(code);
    expect(files).toHaveLength(2);
    expect(files[0].path).toBe("src/App.tsx");
    expect(files[0].content).toContain("import Header");
    expect(files[1].path).toBe("src/components/Header.tsx");
    expect(files[1].content).toContain("function Header");
  });

  it("parses comment format // FILE: path / // END FILE", () => {
    const code = `// FILE: src/App.tsx
export default function App() { return <div>Hello</div>; }
// END FILE

// FILE: src/utils/helpers.ts
export function greet() { return "hi"; }
// END FILE`;

    const files = parseMultiFileCode(code);
    expect(files).toHaveLength(2);
    expect(files[0].path).toBe("src/App.tsx");
    expect(files[1].path).toBe("src/utils/helpers.ts");
  });

  it("handles duplicate paths by keeping the last occurrence", () => {
    const code = `[FILE: src/App.tsx]
function App() { return <div>v1</div>; }

[FILE: src/App.tsx]
function App() { return <div>v2</div>; }`;

    const files = parseMultiFileCode(code);
    expect(files).toHaveLength(1);
    expect(files[0].content).toContain("v2");
  });

  it("normalizes paths without src/ prefix", () => {
    const code = `[FILE: components/Header.tsx]
export default function Header() { return <h1>Hi</h1>; }`;

    const files = parseMultiFileCode(code);
    expect(files).toHaveLength(1);
    expect(files[0].path).toBe("src/components/Header.tsx");
  });

  it("normalizes leading slashes", () => {
    const code = `[FILE: /src/App.tsx]
export default function App() { return <div />; }`;

    const files = parseMultiFileCode(code);
    expect(files[0].path).toBe("src/App.tsx");
  });

  it("strips markdown code fences from content", () => {
    const code = `[FILE: src/App.tsx]
\`\`\`tsx
export default function App() { return <div />; }
\`\`\``;

    const files = parseMultiFileCode(code);
    expect(files[0].content).not.toContain("```");
    expect(files[0].content).toContain("function App");
  });

  it("returns empty array for single-file code without markers", () => {
    const code = `function App() { return <div>Hello</div>; }`;
    const files = parseMultiFileCode(code);
    expect(files).toHaveLength(0);
  });

  it("skips files with empty content", () => {
    const code = `[FILE: src/App.tsx]

[FILE: src/components/Header.tsx]
export default function Header() { return <h1>Hi</h1>; }`;

    const files = parseMultiFileCode(code);
    expect(files).toHaveLength(1);
    expect(files[0].path).toBe("src/components/Header.tsx");
  });

  it("handles backslash paths", () => {
    const code = `[FILE: src\\components\\Header.tsx]
export default function Header() { return <h1>Hi</h1>; }`;

    const files = parseMultiFileCode(code);
    expect(files[0].path).toBe("src/components/Header.tsx");
  });

  it("preserves root-level config files", () => {
    const code = `[FILE: package.json]
{ "name": "my-app" }

[FILE: src/App.tsx]
export default function App() { return <div />; }`;

    const files = parseMultiFileCode(code);
    expect(files[0].path).toBe("package.json");
    expect(files[1].path).toBe("src/App.tsx");
  });

  it("handles ./src/ prefix paths", () => {
    const code = `[FILE: ./src/App.tsx]
export default function App() { return <div />; }`;

    const files = parseMultiFileCode(code);
    expect(files[0].path).toBe("src/App.tsx");
  });
});

describe("hasMultiFileMarkers", () => {
  it("detects bracket format", () => {
    expect(hasMultiFileMarkers("[FILE: src/App.tsx]\ncontent")).toBe(true);
  });

  it("detects comment format", () => {
    expect(hasMultiFileMarkers("// FILE: src/App.tsx\ncontent\n// END FILE")).toBe(true);
  });

  it("returns false for plain code", () => {
    expect(hasMultiFileMarkers("function App() {}")).toBe(false);
  });

  it("returns false for partial comment format (no END FILE)", () => {
    expect(hasMultiFileMarkers("// FILE: src/App.tsx\ncontent")).toBe(false);
  });
});

describe("mergeFileChanges", () => {
  it("merges changed files into existing files", () => {
    const existing = [
      { path: "src/App.tsx", content: "old app" },
      { path: "src/components/Header.tsx", content: "old header" },
    ];
    const changed = [
      { path: "src/components/Header.tsx", content: "new header" },
    ];
    const merged = mergeFileChanges(existing, changed);
    expect(merged).toHaveLength(2);
    expect(merged.find(f => f.path === "src/components/Header.tsx")?.content).toBe("new header");
    expect(merged.find(f => f.path === "src/App.tsx")?.content).toBe("old app");
  });

  it("adds new files from changes", () => {
    const existing = [{ path: "src/App.tsx", content: "app" }];
    const changed = [{ path: "src/utils/helpers.ts", content: "helpers" }];
    const merged = mergeFileChanges(existing, changed);
    expect(merged).toHaveLength(2);
  });

  it("handles empty existing files", () => {
    const merged = mergeFileChanges([], [{ path: "src/App.tsx", content: "app" }]);
    expect(merged).toHaveLength(1);
  });
});

describe("findEntryFile", () => {
  it("finds src/App.tsx as entry point", () => {
    const files = [
      { path: "src/components/Header.tsx", content: "header" },
      { path: "src/App.tsx", content: "app" },
    ];
    expect(findEntryFile(files)).toBe("src/App.tsx");
  });

  it("falls back to first code file when no standard entry exists", () => {
    const files = [
      { path: "src/Main.tsx", content: "main" },
      { path: "src/utils.ts", content: "utils" },
    ];
    expect(findEntryFile(files)).toBe("src/Main.tsx");
  });

  it("returns null for empty files", () => {
    expect(findEntryFile([])).toBeNull();
  });
});

describe("validateImportGraph", () => {
  it("validates a correct import graph", () => {
    const files = [
      { path: "src/App.tsx", content: `import Header from './components/Header';\nexport default function App() {}` },
      { path: "src/components/Header.tsx", content: `export default function Header() {}` },
    ];
    const result = validateImportGraph(files);
    expect(result.valid).toBe(true);
    expect(result.missingImports).toHaveLength(0);
    expect(result.entryFile).toBe("src/App.tsx");
  });

  it("detects missing imports", () => {
    const files = [
      { path: "src/App.tsx", content: `import Sidebar from './components/Sidebar';\nexport default function App() {}` },
    ];
    const result = validateImportGraph(files);
    expect(result.valid).toBe(false);
    expect(result.missingImports).toHaveLength(1);
    expect(result.missingImports[0].from).toBe("src/App.tsx");
    expect(result.missingImports[0].importing).toBe("./components/Sidebar");
  });

  it("ignores external package imports", () => {
    const files = [
      { path: "src/App.tsx", content: `import React from 'react';\nimport { useState } from 'react';\nexport default function App() {}` },
    ];
    const result = validateImportGraph(files);
    expect(result.valid).toBe(true);
    expect(result.missingImports).toHaveLength(0);
  });

  it("resolves imports without file extension", () => {
    const files = [
      { path: "src/App.tsx", content: `import { greet } from './utils/helpers';\nexport default function App() {}` },
      { path: "src/utils/helpers.ts", content: `export function greet() { return 'hi'; }` },
    ];
    const result = validateImportGraph(files);
    expect(result.valid).toBe(true);
    expect(result.missingImports).toHaveLength(0);
  });

  it("resolves parent directory imports", () => {
    const files = [
      { path: "src/App.tsx", content: `export default function App() {}` },
      { path: "src/components/Header.tsx", content: `import { greet } from '../utils/helpers';\nexport default function Header() {}` },
      { path: "src/utils/helpers.ts", content: `export function greet() { return 'hi'; }` },
    ];
    const result = validateImportGraph(files);
    expect(result.valid).toBe(true);
  });

  it("skips non-code files when validating", () => {
    const files = [
      { path: "src/App.tsx", content: `export default function App() {}` },
      { path: "package.json", content: `{ "name": "test" }` },
    ];
    const result = validateImportGraph(files);
    expect(result.valid).toBe(true);
  });
});
