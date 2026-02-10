import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { uiuxAgentService } from "../uiux-agent.service";

describe("UIUXAgentService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getInstance", () => {
    it("returns a singleton instance", () => {
      expect(uiuxAgentService).toBeDefined();
    });
  });

  describe("getDesignSystem", () => {
    it("returns default design system", () => {
      const ds = uiuxAgentService.getDesignSystem();
      expect(ds.colors).toBeDefined();
      expect(ds.colors.primary).toContain("bg-primary");
      expect(ds.spacing).toContain(4);
      expect(ds.borderRadius).toContain("rounded-md");
      expect(ds.fontSizes).toContain("text-base");
      expect(ds.breakpoints).toHaveProperty("sm");
    });
  });

  describe("setDesignSystem", () => {
    it("merges partial design system", () => {
      const original = uiuxAgentService.getDesignSystem();
      uiuxAgentService.setDesignSystem({ spacing: [0, 4, 8, 16] });
      const updated = uiuxAgentService.getDesignSystem();
      expect(updated.spacing).toEqual([0, 4, 8, 16]);
      expect(updated.colors).toEqual(original.colors);
      uiuxAgentService.setDesignSystem({ spacing: original.spacing });
    });
  });

  describe("analyzeFiles", () => {
    it("returns result for empty files array", async () => {
      const result = await uiuxAgentService.analyzeFiles([]);
      expect(result.success).toBe(true);
      expect(result.filesAnalyzed).toBe(0);
      expect(result.issuesFound).toEqual([]);
      expect(result.score).toBe(100);
    });

    it("skips non-UI files", async () => {
      const result = await uiuxAgentService.analyzeFiles([
        { path: "server/index.ts", content: "const x = 1;" },
      ]);
      expect(result.filesAnalyzed).toBe(0);
    });

    it("analyzes tsx files", async () => {
      const result = await uiuxAgentService.analyzeFiles([
        { path: "src/components/test.tsx", content: '<div className="bg-white">Hello</div>' },
      ]);
      expect(result.filesAnalyzed).toBe(1);
    });

    it("detects hardcoded colors", async () => {
      const result = await uiuxAgentService.analyzeFiles([
        {
          path: "src/comp.tsx",
          content: '<div className="bg-[#ff0000]">Red</div>',
        },
      ]);
      const colorIssues = result.issuesFound.filter((i) => i.type === "color_inconsistency");
      expect(colorIssues.length).toBeGreaterThan(0);
    });

    it("detects text-primary usage", async () => {
      const result = await uiuxAgentService.analyzeFiles([
        {
          path: "src/comp.tsx",
          content: '<p className="text-primary">Bad</p>',
        },
      ]);
      const colorIssues = result.issuesFound.filter(
        (i) => i.type === "color_inconsistency" && i.severity === "error"
      );
      expect(colorIssues.length).toBeGreaterThan(0);
    });

    it("detects dark mode issues", async () => {
      const result = await uiuxAgentService.analyzeFiles([
        {
          path: "src/comp.tsx",
          content: '<div className="bg-white text-black">No dark mode</div>',
        },
      ]);
      const darkIssues = result.issuesFound.filter((i) => i.type === "dark_mode_issue");
      expect(darkIssues.length).toBeGreaterThan(0);
    });

    it("detects accessibility issues - missing alt", async () => {
      const result = await uiuxAgentService.analyzeFiles([
        {
          path: "src/comp.tsx",
          content: '<img src="photo.jpg" />',
        },
      ]);
      const a11yIssues = result.issuesFound.filter((i) => i.type === "accessibility_issue");
      expect(a11yIssues.length).toBeGreaterThan(0);
    });

    it("generates recommendations based on issues", async () => {
      const result = await uiuxAgentService.analyzeFiles([
        {
          path: "src/comp.tsx",
          content: '<div className="bg-[#ff0000] bg-white">Bad</div>',
        },
      ]);
      expect(result.recommendations.length).toBeGreaterThan(0);
    });

    it("calculates score correctly", async () => {
      const result = await uiuxAgentService.analyzeFiles([
        {
          path: "src/comp.tsx",
          content: '<div className="flex gap-2">Clean</div>',
        },
      ]);
      expect(result.score).toBeLessThanOrEqual(100);
      expect(result.score).toBeGreaterThanOrEqual(0);
    });

    it("generates summary", async () => {
      const result = await uiuxAgentService.analyzeFiles([]);
      expect(result.summary).toContain("Excellent");
    });
  });

  describe("autoFixIssues", () => {
    it("fixes text-primary to text-foreground", async () => {
      const files = [{ path: "src/comp.tsx", content: '<p className="text-primary">Hello</p>' }];
      const issues = [
        {
          id: "fix1",
          type: "color_inconsistency" as const,
          severity: "error" as const,
          file: "src/comp.tsx",
          element: "text-primary",
          message: "text-primary",
          suggestion: "Use text-foreground",
          autoFixable: true,
        },
      ];
      const results = await uiuxAgentService.autoFixIssues(files, issues);
      expect(results[0].content).toContain("text-foreground");
      expect(results[0].fixed).toBe(1);
    });

    it("fixes dark mode issues", async () => {
      const files = [{ path: "src/comp.tsx", content: '<div className="bg-white">Hello</div>' }];
      const issues = [
        {
          id: "fix2",
          type: "dark_mode_issue" as const,
          severity: "warning" as const,
          file: "src/comp.tsx",
          element: "bg-white",
          message: "Missing dark variant",
          suggestion: "Add dark variant",
          autoFixable: true,
        },
      ];
      const results = await uiuxAgentService.autoFixIssues(files, issues);
      expect(results[0].content).toContain("dark:bg-gray-950");
      expect(results[0].fixed).toBe(1);
    });

    it("skips non-fixable issues", async () => {
      const files = [{ path: "src/comp.tsx", content: "hello" }];
      const issues = [
        {
          id: "skip1",
          type: "spacing_violation" as const,
          severity: "warning" as const,
          file: "src/comp.tsx",
          message: "Too many spacing values",
          suggestion: "Fix it",
          autoFixable: false,
        },
      ];
      const results = await uiuxAgentService.autoFixIssues(files, issues);
      expect(results[0].fixed).toBe(0);
    });
  });

  describe("destroy", () => {
    it("does not throw", () => {
      expect(() => uiuxAgentService.destroy()).not.toThrow();
    });
  });
});
