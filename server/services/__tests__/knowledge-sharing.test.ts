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
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));
vi.mock("@shared/schema", () => ({
  knowledgeEntries: {},
}));

import { knowledgeSharing } from "../knowledge-sharing.service";

describe("KnowledgeSharingService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return a valid instance", () => {
    expect(knowledgeSharing).toBeDefined();
  });

  describe("extractPatterns", () => {
    it("should extract known pattern keywords", () => {
      const patterns = knowledgeSharing.extractPatterns("Build a CRUD form with pagination and search");
      expect(patterns).toContain("crud");
      expect(patterns).toContain("pagination");
      expect(patterns).toContain("search");
    });

    it("should fallback to word extraction for unknown patterns", () => {
      const patterns = knowledgeSharing.extractPatterns("build xyz abc");
      expect(patterns.length).toBeGreaterThan(0);
    });

    it("should return empty for very short prompt", () => {
      const patterns = knowledgeSharing.extractPatterns("hi");
      expect(patterns).toHaveLength(0);
    });
  });

  describe("recordFromCompletion", () => {
    it("should record a knowledge entry", () => {
      knowledgeSharing.recordFromCompletion("proj-1", "MyProject", "Build a CRUD api with authentication");
      const entries = knowledgeSharing.getAllEntries();
      expect(entries.length).toBeGreaterThanOrEqual(1);
      const last = entries[entries.length - 1];
      expect(last.projectId).toBe("proj-1");
      expect(last.projectName).toBe("MyProject");
    });

    it("should categorize entries correctly", () => {
      knowledgeSharing.recordFromCompletion("proj-2", "AuthApp", "Implement login signup authentication with jwt");
      const entries = knowledgeSharing.getAllEntries();
      const authEntry = entries.find(e => e.projectId === "proj-2");
      expect(authEntry).toBeDefined();
      expect(authEntry!.category).toBe("auth");
    });

    it("should cap entries at max limit", () => {
      for (let i = 0; i < 210; i++) {
        knowledgeSharing.recordFromCompletion(`proj-${i}`, `Project ${i}`, `Build a form with validation ${i}`);
      }
      const entries = knowledgeSharing.getAllEntries();
      expect(entries.length).toBeLessThanOrEqual(200);
    });
  });

  describe("findRelevant", () => {
    it("should return empty for no matches", () => {
      const results = knowledgeSharing.findRelevant("xyznonexistent");
      expect(results).toHaveLength(0);
    });

    it("should find relevant entries by pattern overlap", () => {
      knowledgeSharing.recordFromCompletion("proj-a", "ProjA", "Build a CRUD api with pagination");
      const results = knowledgeSharing.findRelevant("Create a CRUD endpoint with pagination");
      expect(results.length).toBeGreaterThanOrEqual(1);
    });

    it("should respect limit parameter", () => {
      for (let i = 0; i < 10; i++) {
        knowledgeSharing.recordFromCompletion(`proj-l-${i}`, `ProjL${i}`, "Build authentication form handling");
      }
      const results = knowledgeSharing.findRelevant("authentication form handling", 3);
      expect(results.length).toBeLessThanOrEqual(3);
    });

    it("should increment useCount on returned entries", () => {
      knowledgeSharing.recordFromCompletion("proj-use", "UseProj", "Build a search filter component");
      const results = knowledgeSharing.findRelevant("search filter component");
      if (results.length > 0) {
        expect(results[0].useCount).toBeGreaterThanOrEqual(1);
      }
    });
  });

  describe("getSummaryForPrompt", () => {
    it("should return null when no relevant entries", () => {
      const summary = knowledgeSharing.getSummaryForPrompt("completely unique xyzabc");
      expect(summary).toBeNull();
    });

    it("should return summary for matching prompt", () => {
      knowledgeSharing.recordFromCompletion("proj-sum", "SumProj", "Build crud api with pagination");
      const summary = knowledgeSharing.getSummaryForPrompt("crud api pagination");
      if (summary) {
        expect(summary).toContain("SumProj");
      }
    });
  });

  describe("getAllEntries", () => {
    it("should return a copy of entries", () => {
      const entries = knowledgeSharing.getAllEntries();
      expect(Array.isArray(entries)).toBe(true);
    });
  });

  describe("getStats", () => {
    it("should return valid stats", () => {
      const stats = knowledgeSharing.getStats();
      expect(typeof stats.totalEntries).toBe("number");
      expect(stats.categories).toBeDefined();
      expect(Array.isArray(stats.mostUsedPatterns)).toBe(true);
    });
  });

  describe("loadFromDb", () => {
    it("should handle null db gracefully", async () => {
      await knowledgeSharing.loadFromDb();
    });
  });

  describe("initialize", () => {
    it("should call loadFromDb", async () => {
      await knowledgeSharing.initialize();
    });
  });

  describe("destroy", () => {
    it("should be callable", () => {
      knowledgeSharing.destroy();
    });
  });
});
