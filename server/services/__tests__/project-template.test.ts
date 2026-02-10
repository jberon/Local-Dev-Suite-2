import { describe, it, expect } from "vitest";

import {
  generatePackageJson,
  generateViteConfig,
  generateTsConfig,
  generateTsConfigNode,
  generateTailwindConfig,
  generatePostCssConfig,
  generateIndexHtml,
  generateMainTsx,
  generateIndexCss,
  extractDependenciesFromCode,
  generateProjectScaffold,
} from "../project-template.service";

describe("generatePackageJson", () => {
  it("should generate valid JSON with project name", () => {
    const result = generatePackageJson({ name: "My App" });
    const parsed = JSON.parse(result);
    expect(parsed.name).toBe("my-app");
    expect(parsed.private).toBe(true);
    expect(parsed.version).toBe("0.1.0");
    expect(parsed.type).toBe("module");
  });

  it("should sanitize project name", () => {
    const result = generatePackageJson({ name: "Hello World! @2024" });
    const parsed = JSON.parse(result);
    expect(parsed.name).toBe("hello-world---2024");
  });

  it("should include base react dependencies", () => {
    const parsed = JSON.parse(generatePackageJson({ name: "test" }));
    expect(parsed.dependencies.react).toBeDefined();
    expect(parsed.dependencies["react-dom"]).toBeDefined();
  });

  it("should include tailwind dev deps by default", () => {
    const parsed = JSON.parse(generatePackageJson({ name: "test" }));
    expect(parsed.devDependencies.tailwindcss).toBeDefined();
    expect(parsed.devDependencies.postcss).toBeDefined();
    expect(parsed.devDependencies.autoprefixer).toBeDefined();
  });

  it("should omit tailwind when useTailwind is false", () => {
    const parsed = JSON.parse(generatePackageJson({ name: "test", useTailwind: false }));
    expect(parsed.devDependencies.tailwindcss).toBeUndefined();
  });

  it("should merge custom dependencies", () => {
    const parsed = JSON.parse(generatePackageJson({ name: "test", dependencies: { axios: "^1.0.0" } }));
    expect(parsed.dependencies.axios).toBe("^1.0.0");
    expect(parsed.dependencies.react).toBeDefined();
  });

  it("should merge custom devDependencies", () => {
    const parsed = JSON.parse(generatePackageJson({ name: "test", devDependencies: { jest: "^29.0.0" } }));
    expect(parsed.devDependencies.jest).toBe("^29.0.0");
  });

  it("should include scripts", () => {
    const parsed = JSON.parse(generatePackageJson({ name: "test" }));
    expect(parsed.scripts.dev).toBe("vite");
    expect(parsed.scripts.build).toBeDefined();
  });
});

describe("generateViteConfig", () => {
  it("should return a vite config string", () => {
    const result = generateViteConfig();
    expect(result).toContain("defineConfig");
    expect(result).toContain("react");
    expect(result).toContain("3001");
  });
});

describe("generateTsConfig", () => {
  it("should return valid JSON-like tsconfig", () => {
    const result = generateTsConfig();
    expect(result).toContain("compilerOptions");
    expect(result).toContain("react-jsx");
    expect(result).toContain("ES2020");
  });
});

describe("generateTsConfigNode", () => {
  it("should return node tsconfig", () => {
    const result = generateTsConfigNode();
    expect(result).toContain("composite");
    expect(result).toContain("vite.config.ts");
  });
});

describe("generateTailwindConfig", () => {
  it("should return tailwind config", () => {
    const result = generateTailwindConfig();
    expect(result).toContain("content");
    expect(result).toContain("tailwindcss");
  });
});

describe("generatePostCssConfig", () => {
  it("should return postcss config", () => {
    const result = generatePostCssConfig();
    expect(result).toContain("tailwindcss");
    expect(result).toContain("autoprefixer");
  });
});

describe("generateIndexHtml", () => {
  it("should include the title", () => {
    const result = generateIndexHtml("My Project");
    expect(result).toContain("<title>My Project</title>");
    expect(result).toContain("<!DOCTYPE html>");
    expect(result).toContain('id="root"');
    expect(result).toContain("main.tsx");
  });
});

describe("generateMainTsx", () => {
  it("should render React app", () => {
    const result = generateMainTsx();
    expect(result).toContain("ReactDOM.createRoot");
    expect(result).toContain("StrictMode");
    expect(result).toContain("import App");
  });
});

describe("generateIndexCss", () => {
  it("should include tailwind directives by default", () => {
    const result = generateIndexCss();
    expect(result).toContain("@tailwind base");
    expect(result).toContain("@tailwind components");
    expect(result).toContain("@tailwind utilities");
  });

  it("should return plain CSS when tailwind is false", () => {
    const result = generateIndexCss(false);
    expect(result).not.toContain("@tailwind");
    expect(result).toContain("box-sizing");
  });
});

describe("extractDependenciesFromCode", () => {
  it("should extract known packages from imports", () => {
    const files = [
      { path: "App.tsx", content: `import { motion } from "framer-motion";\nimport axios from "axios";` },
    ];
    const deps = extractDependenciesFromCode(files);
    expect(deps["framer-motion"]).toBeDefined();
    expect(deps["axios"]).toBeDefined();
  });

  it("should skip react and react-dom", () => {
    const files = [
      { path: "App.tsx", content: `import React from "react";\nimport ReactDOM from "react-dom";` },
    ];
    const deps = extractDependenciesFromCode(files);
    expect(deps["react"]).toBeUndefined();
    expect(deps["react-dom"]).toBeUndefined();
  });

  it("should skip non-ts/js files", () => {
    const files = [
      { path: "styles.css", content: `import { something } from "some-package";` },
    ];
    const deps = extractDependenciesFromCode(files);
    expect(Object.keys(deps)).toHaveLength(0);
  });

  it("should add emotion deps for MUI", () => {
    const files = [
      { path: "App.tsx", content: `import { Button } from "@mui/material";` },
    ];
    const deps = extractDependenciesFromCode(files);
    expect(deps["@mui/material"]).toBeDefined();
    expect(deps["@emotion/react"]).toBeDefined();
    expect(deps["@emotion/styled"]).toBeDefined();
  });

  it("should assign 'latest' for unknown packages", () => {
    const files = [
      { path: "App.tsx", content: `import something from "unknown-package";` },
    ];
    const deps = extractDependenciesFromCode(files);
    expect(deps["unknown-package"]).toBe("latest");
  });
});

describe("generateProjectScaffold", () => {
  it("should return scaffold files including package.json", () => {
    const generated = [{ path: "App.tsx", content: "export default function App() { return <div/>; }" }];
    const files = generateProjectScaffold("Test Project", generated);
    const paths = files.map(f => f.path);
    expect(paths).toContain("package.json");
    expect(paths).toContain("vite.config.ts");
    expect(paths).toContain("tsconfig.json");
    expect(paths).toContain("index.html");
  });

  it("should generate main.tsx when not in generated files", () => {
    const generated = [{ path: "App.tsx", content: "" }];
    const files = generateProjectScaffold("test", generated);
    const paths = files.map(f => f.path);
    expect(paths).toContain("src/main.tsx");
  });

  it("should not duplicate main.tsx if already provided", () => {
    const generated = [{ path: "src/main.tsx", content: "custom main" }];
    const files = generateProjectScaffold("test", generated);
    const mainFiles = files.filter(f => f.path === "src/main.tsx");
    expect(mainFiles).toHaveLength(1);
    expect(mainFiles[0].content).toBe("custom main");
  });

  it("should not duplicate index.css if already provided", () => {
    const generated = [{ path: "src/index.css", content: "body {}" }];
    const files = generateProjectScaffold("test", generated);
    const cssFiles = files.filter(f => f.path === "src/index.css");
    expect(cssFiles).toHaveLength(1);
    expect(cssFiles[0].content).toBe("body {}");
  });

  it("should prefix generated file paths with src/", () => {
    const generated = [{ path: "components/Button.tsx", content: "" }];
    const files = generateProjectScaffold("test", generated);
    const paths = files.map(f => f.path);
    expect(paths).toContain("src/components/Button.tsx");
  });
});
