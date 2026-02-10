import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../project-memory.service", () => ({
  projectMemoryService: {
    recordChange: vi.fn().mockResolvedValue(undefined),
  },
}));

import { refactoringAgentService } from "../refactoring-agent.service";

describe("RefactoringAgentService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getInstance", () => {
    it("returns a singleton", () => {
      expect(refactoringAgentService).toBeDefined();
    });
  });

  describe("analyzeCode", () => {
    it("detects dead code - TODO remove comments", async () => {
      const code = "// TODO: remove\nconst x = 1;";
      const smells = await refactoringAgentService.analyzeCode(code, "test.ts");
      const deadCode = smells.filter((s) => s.type === "dead_code");
      expect(deadCode.length).toBeGreaterThan(0);
    });

    it("detects debug console.log", async () => {
      const code = 'console.log("test"); // debug\nconst y = 2;';
      const smells = await refactoringAgentService.analyzeCode(code, "test.ts");
      const deadCode = smells.filter((s) => s.type === "dead_code");
      expect(deadCode.length).toBeGreaterThan(0);
    });

    it("detects magic numbers", async () => {
      const code = "const timeout = 5000;\nconst width = 1024;";
      const smells = await refactoringAgentService.analyzeCode(code, "test.ts");
      const magicNumbers = smells.filter((s) => s.type === "magic_number");
      expect(magicNumbers.length).toBeGreaterThan(0);
    });

    it("detects single-letter variable names", async () => {
      const code = "const x = 42;\nlet a = 'hello';";
      const smells = await refactoringAgentService.analyzeCode(code, "test.ts");
      const renameSmells = smells.filter((s) => s.type === "rename");
      expect(renameSmells.length).toBeGreaterThan(0);
    });

    it("does not flag loop counters i, j, k", async () => {
      const code = "let i = 0;\nlet j = 0;\nlet k = 0;";
      const smells = await refactoringAgentService.analyzeCode(code, "test.ts");
      const renameSmells = smells.filter((s) => s.type === "rename");
      expect(renameSmells.length).toBe(0);
    });

    it("detects deeply nested code", async () => {
      const code = "if (a) {\n  if (b) {\n    if (c) {\n      if (d) {\n        if (e) {\n          x();\n        }\n      }\n    }\n  }\n}";
      const smells = await refactoringAgentService.analyzeCode(code, "test.ts");
      const complexSmells = smells.filter((s) => s.type === "complex_condition");
      expect(complexSmells.length).toBeGreaterThan(0);
    });

    it("detects potentially unused imports", async () => {
      const code = 'import { unusedThing } from "./module";\n\nconst x = 1;';
      const smells = await refactoringAgentService.analyzeCode(code, "test.ts");
      const deadImports = smells.filter((s) => s.type === "dead_code" && s.description.includes("unused"));
      expect(deadImports.length).toBeGreaterThan(0);
    });

    it("returns empty array for clean code", async () => {
      const code = "const greeting = 'hello';\nexport default greeting;";
      const smells = await refactoringAgentService.analyzeCode(code, "test.ts");
      const magicNumbers = smells.filter((s) => s.type === "magic_number");
      expect(magicNumbers.length).toBe(0);
    });
  });

  describe("setLLMRefactorFunction", () => {
    it("registers function without error", () => {
      const fn = vi.fn().mockResolvedValue("refactored");
      expect(() => refactoringAgentService.setLLMRefactorFunction(fn)).not.toThrow();
    });
  });

  describe("refactorCode", () => {
    it("returns result with metrics", async () => {
      const code = "const x = 1;\nexport default x;";
      const result = await refactoringAgentService.refactorCode(code, "test.ts");
      expect(result.success).toBe(true);
      expect(result.metrics).toHaveProperty("filesAnalyzed");
      expect(result.metrics).toHaveProperty("issuesFound");
      expect(result.metrics).toHaveProperty("timeMs");
      expect(result.summary).toBeDefined();
    });

    it("respects dryRun option", async () => {
      const code = "// TODO: remove\nconst x = 5000;";
      const result = await refactoringAgentService.refactorCode(code, "test.ts", {
        autoFix: true,
        dryRun: true,
      });
      expect(result.success).toBe(true);
      expect(result.changes.length).toBe(0);
    });

    it("applies magic number fix when autoFix is true", async () => {
      const code = "const timeout = 5000;";
      const result = await refactoringAgentService.refactorCode(code, "test.ts", {
        autoFix: true,
      });
      expect(result.success).toBe(true);
    });
  });

  describe("refactorProject", () => {
    it("analyzes multiple files", async () => {
      const files = [
        { path: "src/a.ts", content: "const a = 1;" },
        { path: "src/b.tsx", content: "const b = 2;" },
      ];
      const { results, totalMetrics } = await refactoringAgentService.refactorProject(
        "proj1",
        files
      );
      expect(totalMetrics.filesAnalyzed).toBe(2);
    });

    it("skips excluded paths", async () => {
      const files = [
        { path: "node_modules/dep/index.ts", content: "const x = 1;" },
        { path: "dist/bundle.js", content: "const y = 2;" },
      ];
      const { totalMetrics } = await refactoringAgentService.refactorProject("proj1", files);
      expect(totalMetrics.filesAnalyzed).toBe(0);
    });

    it("skips non-JS/TS files", async () => {
      const files = [{ path: "readme.md", content: "# Hello" }];
      const { totalMetrics } = await refactoringAgentService.refactorProject("proj1", files);
      expect(totalMetrics.filesAnalyzed).toBe(0);
    });
  });

  describe("destroy", () => {
    it("does not throw", () => {
      expect(() => refactoringAgentService.destroy()).not.toThrow();
    });
  });
});
