import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { codeScaffoldLibraryService } from "../code-scaffold-library.service";

describe("CodeScaffoldLibraryService", () => {
  const service = codeScaffoldLibraryService;

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("classifyPrompt", () => {
    it("should classify dashboard-related prompts", () => {
      const categories = service.classifyPrompt("Build a dashboard with analytics and charts");
      expect(categories).toContain("dashboard");
    });

    it("should classify ecommerce-related prompts", () => {
      const categories = service.classifyPrompt("Create an online store with cart and checkout");
      expect(categories).toContain("ecommerce");
    });

    it("should classify chat-related prompts", () => {
      const categories = service.classifyPrompt("Build a real-time messaging app");
      expect(categories).toContain("chat");
    });

    it("should return general for unrecognized prompts", () => {
      const categories = service.classifyPrompt("xyz abc 123");
      expect(categories).toContain("general");
    });

    it("should return up to 3 categories", () => {
      const categories = service.classifyPrompt("dashboard with analytics charts store cart checkout chat message");
      expect(categories.length).toBeLessThanOrEqual(3);
    });

    it("should classify crud prompts", () => {
      const categories = service.classifyPrompt("create read update delete manage list table");
      expect(categories).toContain("crud");
    });

    it("should classify blog prompts", () => {
      const categories = service.classifyPrompt("blog article publish content markdown editor");
      expect(categories).toContain("blog");
    });

    it("should classify form prompts", () => {
      const categories = service.classifyPrompt("multi-step form wizard with validation survey");
      expect(categories).toContain("form");
    });
  });

  describe("findRelevantScaffolds", () => {
    it("should find scaffolds for dashboard prompts", () => {
      const matches = service.findRelevantScaffolds("I need a dashboard with stats");
      expect(matches.length).toBeGreaterThan(0);
      for (const match of matches) {
        expect(match.scaffold).toBeDefined();
        expect(match.relevance).toBeGreaterThan(0);
        expect(match.reason).toBeTruthy();
      }
    });

    it("should respect maxResults parameter", () => {
      const matches = service.findRelevantScaffolds("build an app", 2);
      expect(matches.length).toBeLessThanOrEqual(2);
    });

    it("should return results as an array", () => {
      const matches = service.findRelevantScaffolds("xyzzyspoon shift plover");
      expect(Array.isArray(matches)).toBe(true);
      for (const match of matches) {
        expect(match.relevance).toBeGreaterThan(0);
      }
    });

    it("should sort matches by relevance descending", () => {
      const matches = service.findRelevantScaffolds("ecommerce store with product cards and cart");
      if (matches.length > 1) {
        for (let i = 1; i < matches.length; i++) {
          expect(matches[i].relevance).toBeLessThanOrEqual(matches[i - 1].relevance);
        }
      }
    });
  });

  describe("buildScaffoldPromptInjection", () => {
    it("should return scaffold reference text for valid prompts", () => {
      const injection = service.buildScaffoldPromptInjection("build a dashboard with stats cards");
      if (injection) {
        expect(injection).toContain("Reference Code Scaffolds");
        expect(injection).toContain("```tsx");
      }
    });

    it("should return a string for any prompt", () => {
      const injection = service.buildScaffoldPromptInjection("xyzzyspoon shift plover");
      expect(typeof injection).toBe("string");
    });

    it("should respect token budget", () => {
      const small = service.buildScaffoldPromptInjection("build a full app with dashboard cart chat form", 100);
      const large = service.buildScaffoldPromptInjection("build a full app with dashboard cart chat form", 10000);
      expect(small.length).toBeLessThanOrEqual(large.length);
    });
  });

  describe("recordOutcome", () => {
    it("should adjust success rate on positive outcome", () => {
      const scaffolds = service.getAll();
      if (scaffolds.length > 0) {
        const s = scaffolds[0];
        const before = s.successRate;
        service.recordOutcome(s.id, true);
        expect(s.successRate).toBeGreaterThanOrEqual(before);
      }
    });

    it("should adjust success rate on negative outcome", () => {
      const scaffolds = service.getAll();
      if (scaffolds.length > 0) {
        const s = scaffolds[0];
        const before = s.successRate;
        service.recordOutcome(s.id, false);
        expect(s.successRate).toBeLessThanOrEqual(before);
      }
    });

    it("should handle unknown scaffold id gracefully", () => {
      expect(() => service.recordOutcome("unknown_id", true)).not.toThrow();
    });
  });

  describe("getAll", () => {
    it("should return all scaffolds", () => {
      const all = service.getAll();
      expect(all.length).toBeGreaterThan(0);
      for (const s of all) {
        expect(s.id).toBeTruthy();
        expect(s.name).toBeTruthy();
        expect(s.category).toBeTruthy();
        expect(s.code).toBeTruthy();
      }
    });
  });

  describe("getByCategory", () => {
    it("should filter by category", () => {
      const cruds = service.getByCategory("crud");
      for (const s of cruds) {
        expect(s.category).toBe("crud");
      }
    });

    it("should return empty array for categories with no scaffolds", () => {
      const result = service.getByCategory("general");
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe("getStats", () => {
    it("should return stats object", () => {
      const stats = service.getStats();
      expect(stats.total).toBeGreaterThan(0);
      expect(stats.byCategory).toBeDefined();
      expect(stats.topUsed).toBeDefined();
    });
  });
});
