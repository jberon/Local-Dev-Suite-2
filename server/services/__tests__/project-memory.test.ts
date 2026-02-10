import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../storage", () => ({
  storage: {},
}));

import { projectMemoryService } from "../project-memory.service";

describe("ProjectMemoryService", () => {
  beforeEach(() => {
    projectMemoryService.destroy();
  });

  describe("initializeProject", () => {
    it("creates a new project context", async () => {
      const ctx = await projectMemoryService.initializeProject("p1");
      expect(ctx.projectId).toBe("p1");
      expect(ctx.files).toBeInstanceOf(Map);
      expect(ctx.decisions).toEqual([]);
      expect(ctx.changes).toEqual([]);
      expect(ctx.conventions.length).toBeGreaterThan(0);
    });

    it("returns existing context on second call", async () => {
      const first = await projectMemoryService.initializeProject("p1");
      const second = await projectMemoryService.initializeProject("p1");
      expect(first).toBe(second);
    });
  });

  describe("recordFileMetadata", () => {
    it("stores file metadata", async () => {
      await projectMemoryService.recordFileMetadata("p1", "src/App.tsx", {
        purpose: "Main app",
        type: "component",
        linesOfCode: 50,
      });
      const purposes = await projectMemoryService.getFilePurposes("p1");
      expect(purposes.get("src/App.tsx")).toBe("Main app");
    });

    it("infers file type from path", async () => {
      await projectMemoryService.recordFileMetadata("p1", "src/pages/Home.tsx", {});
      const summary = await projectMemoryService.getProjectSummary("p1");
      expect(summary.fileTypes.page).toBe(1);
    });

    it("updates existing metadata", async () => {
      await projectMemoryService.recordFileMetadata("p1", "f.tsx", { purpose: "old" });
      await projectMemoryService.recordFileMetadata("p1", "f.tsx", { purpose: "new" });
      const purposes = await projectMemoryService.getFilePurposes("p1");
      expect(purposes.get("f.tsx")).toBe("new");
    });
  });

  describe("recordDecision", () => {
    it("adds an architectural decision", async () => {
      const decision = await projectMemoryService.recordDecision("p1", {
        category: "framework",
        title: "Use React",
        description: "React for UI",
        rationale: "Popular",
        alternatives: ["Vue"],
        consequences: ["Need JSX"],
      });
      expect(decision.id).toBeTruthy();
      expect(decision.projectId).toBe("p1");
      expect(decision.status).toBe("active");
    });
  });

  describe("recordChange", () => {
    it("adds a change record", async () => {
      const change = await projectMemoryService.recordChange("p1", {
        type: "feature",
        files: ["src/App.tsx"],
        description: "Added navbar",
        metrics: { filesChanged: 1, linesAdded: 20, linesRemoved: 0, tokensUsed: 100 },
      });
      expect(change.id).toBeTruthy();
      expect(change.projectId).toBe("p1");
      expect(change.timestamp).toBeGreaterThan(0);
    });

    it("trims changes beyond max", async () => {
      for (let i = 0; i < 110; i++) {
        await projectMemoryService.recordChange("p1", {
          type: "modification",
          files: [],
          description: `change ${i}`,
          metrics: { filesChanged: 0, linesAdded: 0, linesRemoved: 0, tokensUsed: 0 },
        });
      }
      const summary = await projectMemoryService.getProjectSummary("p1");
      expect(summary.recentChanges.length).toBeLessThanOrEqual(10);
    });
  });

  describe("recordPatternUsage", () => {
    it("adds a new pattern", async () => {
      await projectMemoryService.recordPatternUsage("p1", "useState", "hooks", ["a.tsx"]);
      const summary = await projectMemoryService.getProjectSummary("p1");
      expect(summary.topPatterns).toHaveLength(1);
      expect(summary.topPatterns[0].pattern).toBe("useState");
    });

    it("increments frequency for existing pattern", async () => {
      await projectMemoryService.recordPatternUsage("p1", "useState", "hooks", ["a.tsx"]);
      await projectMemoryService.recordPatternUsage("p1", "useState", "hooks", ["b.tsx"]);
      const summary = await projectMemoryService.getProjectSummary("p1");
      expect(summary.topPatterns[0].frequency).toBe(2);
      expect(summary.topPatterns[0].files).toContain("a.tsx");
      expect(summary.topPatterns[0].files).toContain("b.tsx");
    });
  });

  describe("getProjectSummary", () => {
    it("returns correct file type counts", async () => {
      await projectMemoryService.recordFileMetadata("p1", "src/components/Nav.tsx", { type: "component" });
      await projectMemoryService.recordFileMetadata("p1", "src/pages/Home.tsx", { type: "page" });
      const summary = await projectMemoryService.getProjectSummary("p1");
      expect(summary.fileCount).toBe(2);
      expect(summary.fileTypes.component).toBe(1);
      expect(summary.fileTypes.page).toBe(1);
    });
  });

  describe("getRelatedFiles", () => {
    it("returns dependencies and dependents", async () => {
      await projectMemoryService.recordFileMetadata("p1", "a.tsx", {
        dependencies: ["b.tsx"],
      });
      await projectMemoryService.recordFileMetadata("p1", "b.tsx", {
        dependencies: [],
      });
      await projectMemoryService.recordFileMetadata("p1", "c.tsx", {
        dependencies: ["a.tsx"],
      });
      const related = await projectMemoryService.getRelatedFiles("p1", "a.tsx");
      expect(related).toContain("b.tsx");
      expect(related).toContain("c.tsx");
    });

    it("returns empty for unknown file", async () => {
      const related = await projectMemoryService.getRelatedFiles("p1", "unknown.tsx");
      expect(related).toEqual([]);
    });
  });

  describe("getContextForGeneration", () => {
    it("returns summary and conventions", async () => {
      await projectMemoryService.recordFileMetadata("p1", "src/App.tsx", { type: "component", purpose: "Main" });
      const ctx = await projectMemoryService.getContextForGeneration("p1");
      expect(ctx.summary).toContain("1 file");
      expect(ctx.conventions.length).toBeGreaterThan(0);
      expect(ctx.fileStructure).toContain("src/App.tsx");
    });

    it("returns no-files message for empty project", async () => {
      const ctx = await projectMemoryService.getContextForGeneration("empty");
      expect(ctx.fileStructure).toBe("No files tracked yet");
    });
  });

  describe("supersededDecision", () => {
    it("marks a decision as superseded", async () => {
      const d = await projectMemoryService.recordDecision("p1", {
        category: "framework",
        title: "Use Vue",
        description: "Vue",
        rationale: "Simple",
        alternatives: [],
        consequences: [],
      });
      await projectMemoryService.supersededDecision("p1", d.id, "new-id");
      const summary = await projectMemoryService.getProjectSummary("p1");
      expect(summary.activeDecisions).toHaveLength(0);
    });
  });

  describe("clearProjectMemory", () => {
    it("removes all context for a project", async () => {
      await projectMemoryService.initializeProject("p1");
      projectMemoryService.clearProjectMemory("p1");
      const ctx = await projectMemoryService.getContextForGeneration("p1");
      expect(ctx.fileStructure).toBe("No files tracked yet");
    });
  });

  describe("computeSmartDiff", () => {
    it("returns none for identical content", () => {
      const result = projectMemoryService.computeSmartDiff("abc", "abc");
      expect(result.changeType).toBe("none");
      expect(result.changeRatio).toBe(0);
    });

    it("detects minor changes", () => {
      const old = Array(20).fill("line").join("\n");
      const newContent = old + "\nnew line";
      const result = projectMemoryService.computeSmartDiff(old, newContent);
      expect(result.changeType).toBe("minor");
    });

    it("detects rewrite", () => {
      const result = projectMemoryService.computeSmartDiff("old code\nold line", "new code\nnew line\nextra");
      expect(["significant", "rewrite"]).toContain(result.changeType);
    });
  });

  describe("buildDependencyGraph", () => {
    it("returns nodes and edges", async () => {
      await projectMemoryService.recordFileMetadata("p1", "a.tsx", { dependencies: ["b.tsx"] });
      await projectMemoryService.recordFileMetadata("p1", "b.tsx", { dependencies: [] });
      const graph = await projectMemoryService.buildDependencyGraph("p1");
      expect(graph.nodes).toHaveLength(2);
      expect(graph.edges).toHaveLength(1);
    });

    it("identifies orphans", async () => {
      await projectMemoryService.recordFileMetadata("p1", "orphan.tsx", { dependencies: [] });
      const graph = await projectMemoryService.buildDependencyGraph("p1");
      expect(graph.orphans).toContain("orphan.tsx");
    });
  });

  describe("recordError / getSimilarErrors / getSuccessfulFixes", () => {
    it("records and retrieves errors", () => {
      projectMemoryService.recordError("p1", {
        type: "TypeError",
        message: "Cannot read property 'foo' of undefined",
        fixSuccessful: false,
      });
      const similar = projectMemoryService.getSimilarErrors("p1", "Cannot read property 'bar' of undefined");
      expect(similar.length).toBeGreaterThan(0);
    });

    it("returns successful fixes by error type", () => {
      projectMemoryService.recordError("p1", {
        type: "SyntaxError",
        message: "Unexpected token",
        fix: "Added semicolon",
        fixSuccessful: true,
      });
      const fixes = projectMemoryService.getSuccessfulFixes("p1", "SyntaxError");
      expect(fixes).toContain("Added semicolon");
    });

    it("returns empty for no matching errors", () => {
      const fixes = projectMemoryService.getSuccessfulFixes("p1", "RuntimeError");
      expect(fixes).toEqual([]);
    });
  });

  describe("getErrorPatterns", () => {
    it("aggregates error patterns with counts", () => {
      projectMemoryService.recordError("p1", { type: "A", message: "err1", fixSuccessful: true });
      projectMemoryService.recordError("p1", { type: "A", message: "err1", fixSuccessful: false });
      const patterns = projectMemoryService.getErrorPatterns("p1");
      expect(patterns.length).toBeGreaterThan(0);
      expect(patterns[0].count).toBe(2);
    });
  });

  describe("trackActiveDependency / getActiveDependencies", () => {
    it("tracks file access", () => {
      projectMemoryService.trackActiveDependency("p1", "a.tsx", "read");
      const deps = projectMemoryService.getActiveDependencies("p1");
      expect(deps).toHaveLength(1);
      expect(deps[0].file).toBe("a.tsx");
      expect(deps[0].accessCount).toBe(1);
    });

    it("increments access count on repeated tracking", () => {
      projectMemoryService.trackActiveDependency("p1", "a.tsx", "read");
      projectMemoryService.trackActiveDependency("p1", "a.tsx", "write");
      const deps = projectMemoryService.getActiveDependencies("p1");
      expect(deps[0].accessCount).toBe(2);
    });
  });

  describe("getHighPriorityFiles", () => {
    it("returns files within token budget", async () => {
      await projectMemoryService.recordFileMetadata("p1", "a.tsx", { linesOfCode: 10 });
      projectMemoryService.trackActiveDependency("p1", "a.tsx", "write");
      const files = projectMemoryService.getHighPriorityFiles("p1", 10000);
      expect(files).toContain("a.tsx");
    });
  });

  describe("getFileHierarchy", () => {
    it("returns null for unknown project", () => {
      expect(projectMemoryService.getFileHierarchy("unknown")).toBeNull();
    });

    it("builds tree from tracked files", async () => {
      await projectMemoryService.recordFileMetadata("p1", "src/components/Nav.tsx", {});
      await projectMemoryService.recordFileMetadata("p1", "src/App.tsx", {});
      const hierarchy = projectMemoryService.getFileHierarchy("p1");
      expect(hierarchy).not.toBeNull();
      expect(hierarchy!.stats.files).toBe(2);
      expect(hierarchy!.stats.folders).toBeGreaterThan(0);
    });
  });

  describe("buildContextWithErrorHistory", () => {
    it("returns empty arrays for project without errors", () => {
      const ctx = projectMemoryService.buildContextWithErrorHistory("p1");
      expect(ctx.recentErrors).toEqual([]);
      expect(ctx.similarErrors).toEqual([]);
      expect(ctx.successfulFixes).toEqual([]);
    });

    it("returns similar errors when currentError provided", () => {
      projectMemoryService.recordError("p1", {
        type: "TypeError",
        message: "Cannot read undefined",
        fixSuccessful: false,
      });
      const ctx = projectMemoryService.buildContextWithErrorHistory("p1", {
        type: "TypeError",
        message: "Cannot read undefined",
      });
      expect(ctx.similarErrors.length).toBeGreaterThan(0);
    });
  });

  describe("clearErrorHistory", () => {
    it("removes error history and active deps", () => {
      projectMemoryService.recordError("p1", { type: "A", message: "err", fixSuccessful: false });
      projectMemoryService.trackActiveDependency("p1", "f.tsx", "read");
      projectMemoryService.clearErrorHistory("p1");
      expect(projectMemoryService.getSimilarErrors("p1", "err")).toEqual([]);
      expect(projectMemoryService.getActiveDependencies("p1")).toEqual([]);
    });
  });

  describe("getChangeImpact", () => {
    it("returns low impact for file with no dependents", async () => {
      await projectMemoryService.recordFileMetadata("p1", "standalone.tsx", { dependencies: [] });
      const impact = await projectMemoryService.getChangeImpact("p1", "standalone.tsx");
      expect(impact.impactLevel).toBe("low");
    });

    it("returns higher impact for files with dependents", async () => {
      await projectMemoryService.recordFileMetadata("p1", "base.tsx", { dependencies: [], type: "type" });
      await projectMemoryService.recordFileMetadata("p1", "a.tsx", { dependencies: ["base.tsx"] });
      await projectMemoryService.recordFileMetadata("p1", "b.tsx", { dependencies: ["base.tsx"] });
      await projectMemoryService.recordFileMetadata("p1", "c.tsx", { dependencies: ["base.tsx"] });
      await projectMemoryService.recordFileMetadata("p1", "d.tsx", { dependencies: ["base.tsx"] });
      const impact = await projectMemoryService.getChangeImpact("p1", "base.tsx");
      expect(["high", "critical"]).toContain(impact.impactLevel);
      expect(impact.recommendations.length).toBeGreaterThan(0);
    });
  });

  describe("destroy", () => {
    it("clears all data", async () => {
      await projectMemoryService.initializeProject("p1");
      projectMemoryService.destroy();
      expect(projectMemoryService.getFileHierarchy("p1")).toBeNull();
    });
  });
});
