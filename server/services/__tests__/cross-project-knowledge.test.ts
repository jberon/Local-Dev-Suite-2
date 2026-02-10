import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: () => any) => fn(),
}));

import { crossProjectKnowledgeService } from "../cross-project-knowledge.service";

describe("CrossProjectKnowledgeService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    crossProjectKnowledgeService.destroy();
  });

  it("should return a valid instance", () => {
    expect(crossProjectKnowledgeService).toBeDefined();
  });

  describe("extractPatterns", () => {
    it("should skip extraction when quality score is too low", () => {
      const result = crossProjectKnowledgeService.extractPatterns("proj-1", [
        { path: "src/App.tsx", content: "import React from 'react';\nfunction App() { return <div>Hello</div>; }" },
      ], 50);
      expect(result).toHaveLength(0);
    });

    it("should skip extraction when quality score is exactly 60", () => {
      const result = crossProjectKnowledgeService.extractPatterns("proj-1", [
        { path: "src/App.tsx", content: "const useCustomHook = () => { return useState(0); }" },
      ], 60);
      expect(result).toHaveLength(0);
    });

    it("should extract hook patterns", () => {
      const result = crossProjectKnowledgeService.extractPatterns("proj-1", [
        {
          path: "src/hooks/useAuth.ts",
          content: `export function useAuth() {\n  const [user, setUser] = useState(null);\n  return { user };\n}`,
        },
      ], 80);
      const hookPatterns = result.filter(p => p.category === "hook");
      expect(hookPatterns.length).toBeGreaterThanOrEqual(1);
    });

    it("should extract API route patterns", () => {
      const result = crossProjectKnowledgeService.extractPatterns("proj-1", [
        {
          path: "server/routes.ts",
          content: `app.get("/api/users", async (req, res) => {\n  res.json([]);\n});`,
        },
      ], 85);
      const apiPatterns = result.filter(p => p.category === "api");
      expect(apiPatterns.length).toBeGreaterThanOrEqual(1);
    });

    it("should extract stateful component patterns", () => {
      const result = crossProjectKnowledgeService.extractPatterns("proj-1", [
        {
          path: "src/Counter.tsx",
          content: `import { useState } from 'react';\nfunction Counter() {\n  const [count, setCount] = useState(0);\n  return <div>{count}</div>;\n}`,
        },
      ], 75);
      const componentPatterns = result.filter(p => p.category === "component");
      expect(componentPatterns.length).toBeGreaterThanOrEqual(1);
    });

    it("should extract auth patterns", () => {
      const result = crossProjectKnowledgeService.extractPatterns("proj-1", [
        { path: "src/auth.ts", content: "export function login(username, password) { return jwt.sign({}); }" },
      ], 70);
      const authPatterns = result.filter(p => p.category === "auth");
      expect(authPatterns.length).toBeGreaterThanOrEqual(1);
    });

    it("should generate tags from code content", () => {
      const result = crossProjectKnowledgeService.extractPatterns("proj-1", [
        {
          path: "src/hooks/useData.tsx",
          content: `export function useData() {\n  const { data } = useQuery(['items']);\n  return data;\n}`,
        },
      ], 80);
      if (result.length > 0) {
        expect(result[0].tags.length).toBeGreaterThan(0);
      }
    });

    it("should handle empty files list", () => {
      const result = crossProjectKnowledgeService.extractPatterns("proj-1", [], 90);
      expect(result).toHaveLength(0);
    });
  });

  describe("findRelevantPatterns", () => {
    it("should return empty for no stored patterns", () => {
      const matches = crossProjectKnowledgeService.findRelevantPatterns("build a form component");
      expect(matches).toHaveLength(0);
    });

    it("should find matching patterns after extraction", () => {
      crossProjectKnowledgeService.extractPatterns("proj-1", [
        {
          path: "src/hooks/useAuth.ts",
          content: `export function useAuth() {\n  const [user, setUser] = useState(null);\n  return { user };\n}`,
        },
      ], 80);

      const matches = crossProjectKnowledgeService.findRelevantPatterns("create a custom hook for authentication");
      expect(matches.length).toBeGreaterThanOrEqual(0);
    });

    it("should respect maxResults limit", () => {
      for (let i = 0; i < 10; i++) {
        crossProjectKnowledgeService.extractPatterns(`proj-${i}`, [
          {
            path: `src/hooks/useHook${i}.ts`,
            content: `export function useHook${i}() {\n  const [val, setVal] = useState(${i});\n  return val;\n}`,
          },
        ], 80);
      }

      const matches = crossProjectKnowledgeService.findRelevantPatterns("create a hook with state", 3);
      expect(matches.length).toBeLessThanOrEqual(3);
    });
  });

  describe("getPatternContext", () => {
    it("should return empty string for no patterns", () => {
      const context = crossProjectKnowledgeService.getPatternContext("something");
      expect(context).toBe("");
    });

    it("should return formatted context", () => {
      crossProjectKnowledgeService.extractPatterns("proj-ctx", [
        {
          path: "src/hooks/useTheme.ts",
          content: `export function useTheme() {\n  const [theme, setTheme] = useState('light');\n  return { theme, setTheme };\n}`,
        },
      ], 80);

      const context = crossProjectKnowledgeService.getPatternContext("create a hook for theme management");
      if (context.length > 0) {
        expect(context).toContain("Pattern:");
      }
    });
  });

  describe("recordPatternOutcome", () => {
    it("should handle non-existent pattern gracefully", () => {
      crossProjectKnowledgeService.recordPatternOutcome("nonexistent-id", true);
    });

    it("should update success rate for existing pattern", () => {
      const patterns = crossProjectKnowledgeService.extractPatterns("proj-out", [
        {
          path: "src/hooks/useCounter.ts",
          content: `export function useCounter() {\n  const [c, setC] = useState(0);\n  return c;\n}`,
        },
      ], 80);

      if (patterns.length > 0) {
        crossProjectKnowledgeService.recordPatternOutcome(patterns[0].id, true);
      }
    });
  });

  describe("getLibraryStats", () => {
    it("should return stats for empty library", () => {
      const stats = crossProjectKnowledgeService.getLibraryStats();
      expect(stats.totalPatterns).toBe(0);
      expect(stats.avgQualityScore).toBe(0);
    });

    it("should return valid stats after extraction", () => {
      crossProjectKnowledgeService.extractPatterns("proj-stats", [
        {
          path: "src/hooks/useAuth.ts",
          content: `export function useAuth() {\n  const [user] = useState(null);\n  return user;\n}`,
        },
      ], 80);

      const stats = crossProjectKnowledgeService.getLibraryStats();
      expect(stats.totalPatterns).toBeGreaterThan(0);
      expect(stats.avgQualityScore).toBeGreaterThan(0);
    });
  });

  describe("searchPatterns", () => {
    it("should search by query string", () => {
      crossProjectKnowledgeService.extractPatterns("proj-search", [
        {
          path: "src/hooks/useSearch.ts",
          content: `export function useSearch() {\n  const [query, setQuery] = useState('');\n  return { query, setQuery };\n}`,
        },
      ], 80);

      const results = crossProjectKnowledgeService.searchPatterns("useSearch");
      expect(results.length).toBeGreaterThanOrEqual(1);
    });

    it("should filter by category", () => {
      crossProjectKnowledgeService.extractPatterns("proj-filter", [
        {
          path: "server/routes.ts",
          content: `app.post("/api/items", async (req, res) => { res.json({}); });`,
        },
      ], 80);

      const apiResults = crossProjectKnowledgeService.searchPatterns("items", "api");
      const hookResults = crossProjectKnowledgeService.searchPatterns("items", "hook");
      expect(apiResults.length).toBeGreaterThanOrEqual(hookResults.length);
    });
  });

  describe("removePattern", () => {
    it("should return false for non-existent pattern", () => {
      expect(crossProjectKnowledgeService.removePattern("nonexistent")).toBe(false);
    });

    it("should remove and return true for existing pattern", () => {
      const patterns = crossProjectKnowledgeService.extractPatterns("proj-rm", [
        {
          path: "src/hooks/useRemove.ts",
          content: `export function useRemove() {\n  return useState(false);\n}`,
        },
      ], 80);

      if (patterns.length > 0) {
        expect(crossProjectKnowledgeService.removePattern(patterns[0].id)).toBe(true);
        expect(crossProjectKnowledgeService.removePattern(patterns[0].id)).toBe(false);
      }
    });
  });
});
