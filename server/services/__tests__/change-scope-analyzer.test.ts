import { describe, it, expect } from "vitest";
import { changeScopeAnalyzerService } from "../change-scope-analyzer.service";

const SAMPLE_CODE = `import React from 'react';
import { useState } from 'react';

interface Props {
  title: string;
}

function Header({ title }: Props) {
  return <header><h1>{title}</h1></header>;
}

function Sidebar() {
  return (
    <nav>
      <ul>
        <li>Home</li>
        <li>About</li>
      </ul>
    </nav>
  );
}

function Footer() {
  return <footer><p>Copyright 2024</p></footer>;
}

export default function App() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <Header title="My App" />
      <Sidebar />
      <main>
        <button onClick={() => setCount(c => c + 1)}>Count: {count}</button>
      </main>
      <Footer />
    </div>
  );
}`;

describe("ChangeScopeAnalyzerService", () => {
  describe("analyzeScope", () => {
    it("returns full-regeneration for short code", () => {
      const result = changeScopeAnalyzerService.analyzeScope("change the button", "const x = 1;");
      expect(result.strategy).toBe("full-regeneration");
      expect(result.estimatedChangeRatio).toBe(1.0);
    });

    it("returns full-regeneration for redesign requests", () => {
      const result = changeScopeAnalyzerService.analyzeScope("redesign the entire app from scratch", SAMPLE_CODE);
      expect(result.strategy).toBe("full-regeneration");
    });

    it("returns full-regeneration for rebuild requests", () => {
      const result = changeScopeAnalyzerService.analyzeScope("completely rebuild the layout", SAMPLE_CODE);
      expect(result.strategy).toBe("full-regeneration");
    });

    it("returns targeted-patch or section-rewrite for narrow changes", () => {
      const result = changeScopeAnalyzerService.analyzeScope("change the Footer text", SAMPLE_CODE);
      expect(["targeted-patch", "section-rewrite"]).toContain(result.strategy);
      expect(result.estimatedChangeRatio).toBeLessThan(0.7);
    });

    it("identifies affected files with sections", () => {
      const result = changeScopeAnalyzerService.analyzeScope("update the Sidebar navigation", SAMPLE_CODE);
      expect(result.affectedFiles.length).toBeGreaterThan(0);
      const affected = result.affectedFiles[0];
      expect(affected.affectedSections.length).toBeGreaterThan(0);
      const sidebarSection = affected.affectedSections.find(s => s.name === "Sidebar");
      expect(sidebarSection).toBeDefined();
    });

    it("provides context sections for affected code", () => {
      const result = changeScopeAnalyzerService.analyzeScope("update the Sidebar", SAMPLE_CODE);
      expect(result.affectedFiles.length).toBeGreaterThan(0);
      const file = result.affectedFiles[0];
      expect(file.contextSections.length).toBeGreaterThan(0);
    });

    it("falls back to main components when no matches found", () => {
      const result = changeScopeAnalyzerService.analyzeScope("add some logging", SAMPLE_CODE);
      expect(result.affectedFiles.length).toBeGreaterThan(0);
    });

    it("handles multi-file input", () => {
      const files = [
        { path: "App.tsx", content: SAMPLE_CODE },
        { path: "utils.ts", content: "export function helper() { return 42; }\n".repeat(10) },
      ];
      const result = changeScopeAnalyzerService.analyzeScope("update the helper function", SAMPLE_CODE, files);
      expect(result.affectedFiles.some(f => f.path === "utils.ts")).toBe(true);
    });
  });

  describe("parseCodeSections", () => {
    it("parses components", () => {
      const sections = changeScopeAnalyzerService.parseCodeSections(SAMPLE_CODE);
      const componentNames = sections.filter(s => s.type === "component").map(s => s.name);
      expect(componentNames).toContain("Header");
      expect(componentNames).toContain("Sidebar");
      expect(componentNames).toContain("Footer");
      expect(componentNames).toContain("App");
    });

    it("parses imports", () => {
      const sections = changeScopeAnalyzerService.parseCodeSections(SAMPLE_CODE);
      const imports = sections.filter(s => s.type === "import");
      expect(imports.length).toBeGreaterThan(0);
    });

    it("parses interfaces as type sections", () => {
      const sections = changeScopeAnalyzerService.parseCodeSections(SAMPLE_CODE);
      const types = sections.filter(s => s.type === "type");
      expect(types.some(t => t.name === "Props")).toBe(true);
    });

    it("tracks start and end lines", () => {
      const sections = changeScopeAnalyzerService.parseCodeSections(SAMPLE_CODE);
      for (const sec of sections) {
        expect(sec.startLine).toBeLessThanOrEqual(sec.endLine);
        expect(sec.code.length).toBeGreaterThan(0);
      }
    });

    it("parses hooks correctly", () => {
      const code = `function useCustomHook() {\n  const [val, setVal] = useState(0);\n  return val;\n}`;
      const sections = changeScopeAnalyzerService.parseCodeSections(code);
      expect(sections.some(s => s.type === "hook" && s.name === "useCustomHook")).toBe(true);
    });

    it("parses constants", () => {
      const code = "const MAX_RETRIES = 3;\nconst API_URL = \"https://api.example.com\";";
      const sections = changeScopeAnalyzerService.parseCodeSections(code);
      expect(sections.some(s => s.type === "constant" && s.name === "MAX_RETRIES")).toBe(true);
    });
  });

  describe("buildPatchContext", () => {
    it("returns empty string for empty affected files", () => {
      expect(changeScopeAnalyzerService.buildPatchContext({
        strategy: "targeted-patch",
        reason: "test",
        affectedFiles: [],
        estimatedChangeRatio: 0,
      })).toBe("");
    });

    it("includes file path and section markers", () => {
      const scope = changeScopeAnalyzerService.analyzeScope("update the Header", SAMPLE_CODE);
      const ctx = changeScopeAnalyzerService.buildPatchContext(scope);
      expect(ctx).toContain("FILE:");
      expect(ctx).toContain("Sections to modify");
    });

    it("includes context sections when present", () => {
      const scope = changeScopeAnalyzerService.analyzeScope("update the Header", SAMPLE_CODE);
      if (scope.affectedFiles[0]?.contextSections.length > 0) {
        const ctx = changeScopeAnalyzerService.buildPatchContext(scope);
        expect(ctx).toContain("Context (DO NOT MODIFY)");
      }
    });
  });
});
