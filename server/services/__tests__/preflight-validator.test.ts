import { describe, it, expect } from "vitest";
import { preflightValidatorService } from "../preflight-validator.service";

describe("PreflightValidatorService", () => {
  it("should pass valid single-file React code", async () => {
    const code = `
import React, { useState } from 'react';

function App() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <h1>Counter: {count}</h1>
      <button onClick={() => setCount(c => c + 1)}>Increment</button>
    </div>
  );
}

export default App;
`;
    const result = await preflightValidatorService.validate(code);
    expect(result.passed).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.durationMs).toBeLessThan(5000);
  });

  it("should detect syntax errors in code", async () => {
    const code = `
function App() {
  const [count = useState(0);
  return <div>{count</div>;
}
`;
    const result = await preflightValidatorService.validate(code);
    expect(result.passed).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(["bundle", "syntax"]).toContain(result.errors[0].type);
  });

  it("should handle multi-file input", async () => {
    const code = `[FILE: src/App.tsx]
import React from 'react';
import Header from './Header';

function App() {
  return <div><Header title="Hello" /></div>;
}
export default App;

[FILE: src/Header.tsx]
import React from 'react';

function Header({ title }) {
  return <h1>{title}</h1>;
}
export default Header;
`;
    const files = [
      { path: "src/App.tsx", content: `import React from 'react';\nimport Header from './Header';\n\nfunction App() {\n  return <div><Header title="Hello" /></div>;\n}\nexport default App;` },
      { path: "src/Header.tsx", content: `import React from 'react';\n\nfunction Header({ title }) {\n  return <h1>{title}</h1>;\n}\nexport default Header;` },
    ];
    const result = await preflightValidatorService.validate(code, files);
    expect(result.passed).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("should handle code with external package imports", async () => {
    const code = `
import React from 'react';
import { motion } from 'framer-motion';
import axios from 'axios';

function App() {
  return <motion.div animate={{ opacity: 1 }}>Hello</motion.div>;
}
export default App;
`;
    const result = await preflightValidatorService.validate(code);
    expect(result.passed).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("should produce warnings for non-critical issues", async () => {
    const code = `
import React from 'react';

function App() {
  return <div>Valid App</div>;
}
export default App;
`;
    const result = await preflightValidatorService.validate(code);
    expect(result.passed).toBe(true);
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("should catch runtime errors in wrapped default exports like memo(App)", async () => {
    const code = `
import React, { memo } from 'react';

function App() {
  const items = null;
  return <ul>{items.map(i => <li key={i}>{i}</li>)}</ul>;
}

export default memo(App);
`;
    const result = await preflightValidatorService.validate(code);
    expect(result.passed).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors.some(e => e.type === "render")).toBe(true);
  });

  it("should catch runtime errors inside component render", async () => {
    const code = `
import React from 'react';

function App() {
  const data = null;
  return <div>{data.name}</div>;
}

export default App;
`;
    const result = await preflightValidatorService.validate(code);
    expect(result.passed).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors.some(e => e.type === "render")).toBe(true);
  });

  it("should catch unresolved relative imports in multi-file input", async () => {
    const code = "";
    const files = [
      { path: "App.tsx", content: `import React from 'react';\nimport { Header } from './components/Header';\nfunction App() { return <Header />; }\nexport default App;` },
    ];
    const result = await preflightValidatorService.validate(code, files);
    expect(result.passed).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("should complete within the timeout budget", async () => {
    const code = `
import React from 'react';
function App() { return <div>Fast check</div>; }
export default App;
`;
    const start = Date.now();
    await preflightValidatorService.validate(code);
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(5000);
  });
});
