import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { errorPreventionService } from "../error-prevention.service";

describe("ErrorPreventionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return a valid instance", () => {
    expect(errorPreventionService).toBeDefined();
  });

  describe("analyzeCode", () => {
    it("should return a prevention result for empty files", () => {
      const result = errorPreventionService.analyzeCode("project-1", []);
      expect(result.potentialErrors).toEqual([]);
      expect(result.riskScore).toBe(0);
      expect(result.recommendations).toEqual([]);
      expect(result.safePatterns).toEqual([]);
    });

    it("should detect unsafe any type", () => {
      const result = errorPreventionService.analyzeCode("project-1", [
        { path: "test.ts", content: "const x: any;\nconst y: any;" },
      ]);
      const anyErrors = result.potentialErrors.filter(
        (e) => e.pattern.id === "unsafe-any"
      );
      expect(anyErrors.length).toBeGreaterThanOrEqual(1);
    });

    it("should detect dangerouslySetInnerHTML usage", () => {
      const result = errorPreventionService.analyzeCode("project-1", [
        { path: "comp.tsx", content: '<div dangerouslySetInnerHTML={{ __html: data }} />' },
      ]);
      const securityErrors = result.potentialErrors.filter(
        (e) => e.pattern.category === "security"
      );
      expect(securityErrors.length).toBeGreaterThanOrEqual(1);
    });

    it("should detect unhandled promise chains", () => {
      const result = errorPreventionService.analyzeCode("project-1", [
        { path: "api.ts", content: 'fetchData().then(data => process(data))' },
      ]);
      const asyncErrors = result.potentialErrors.filter(
        (e) => e.pattern.id === "unhandled-promise"
      );
      expect(asyncErrors.length).toBeGreaterThanOrEqual(1);
    });

    it("should skip patterns inside comments", () => {
      const result = errorPreventionService.analyzeCode("project-1", [
        { path: "test.ts", content: '// const x: any;\n' },
      ]);
      const anyErrors = result.potentialErrors.filter(
        (e) => e.pattern.id === "unsafe-any"
      );
      expect(anyErrors).toHaveLength(0);
    });

    it("should identify safe patterns", () => {
      const result = errorPreventionService.analyzeCode("project-1", [
        {
          path: "app.tsx",
          content: `
            const x = obj?.prop;
            const y = val ?? 'default';
            try { doSomething(); } catch (e) { handle(e); }
          `,
        },
      ]);
      expect(result.safePatterns).toContain("Using optional chaining");
      expect(result.safePatterns).toContain("Using nullish coalescing");
      expect(result.safePatterns).toContain("Using try/catch error handling");
    });

    it("should sort errors by severity", () => {
      const result = errorPreventionService.analyzeCode("project-1", [
        {
          path: "mixed.ts",
          content: `const x: any;\ndangerouslySetInnerHTML={}\nfetchData().then(d => d)`,
        },
      ]);
      if (result.potentialErrors.length >= 2) {
        const severityOrder: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
        for (let i = 1; i < result.potentialErrors.length; i++) {
          expect(
            severityOrder[result.potentialErrors[i - 1].pattern.severity]
          ).toBeLessThanOrEqual(
            severityOrder[result.potentialErrors[i].pattern.severity]
          );
        }
      }
    });

    it("should calculate risk score", () => {
      const result = errorPreventionService.analyzeCode("project-1", [
        { path: "risky.ts", content: 'dangerouslySetInnerHTML={}\nconst x: any;' },
      ]);
      expect(result.riskScore).toBeGreaterThan(0);
      expect(result.riskScore).toBeLessThanOrEqual(100);
    });
  });

  describe("recordError", () => {
    it("should record an error for a project", () => {
      errorPreventionService.recordError("proj-1", "TypeError: undefined", "file.ts");
      const stats = errorPreventionService.getPatternStats();
      expect(stats).toBeDefined();
    });

    it("should handle recording multiple errors", () => {
      for (let i = 0; i < 5; i++) {
        errorPreventionService.recordError("proj-2", `Error ${i}`, `file${i}.ts`);
      }
      const stats = errorPreventionService.getPatternStats();
      expect(stats.length).toBeGreaterThan(0);
    });
  });

  describe("markErrorFixed", () => {
    it("should mark an error as fixed", () => {
      errorPreventionService.recordError("proj-fix", "TypeError: null reference", "a.ts");
      errorPreventionService.markErrorFixed("proj-fix", "TypeError: null reference", "add null check");
    });

    it("should handle non-existent project gracefully", () => {
      errorPreventionService.markErrorFixed("nonexistent", "some error");
    });
  });

  describe("getPatternStats", () => {
    it("should return stats for all initialized patterns", () => {
      const stats = errorPreventionService.getPatternStats();
      expect(stats.length).toBeGreaterThan(0);
      for (const stat of stats) {
        expect(stat.id).toBeDefined();
        expect(stat.category).toBeDefined();
        expect(typeof stat.occurrences).toBe("number");
      }
    });
  });

  describe("destroy", () => {
    it("should clear all data on destroy", () => {
      errorPreventionService.destroy();
      const stats = errorPreventionService.getPatternStats();
      expect(stats).toHaveLength(0);
    });
  });
});
