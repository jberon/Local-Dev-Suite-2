import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { projectStateService } from "../project-state.service";

describe("ProjectStateService", () => {
  beforeEach(() => {
    projectStateService.destroy();
  });

  describe("getState", () => {
    it("returns undefined for unknown project", () => {
      expect(projectStateService.getState("unknown")).toBeUndefined();
    });

    it("returns state after initialization", () => {
      projectStateService.initializeState("p1");
      const state = projectStateService.getState("p1");
      expect(state).toBeDefined();
      expect(state!.projectId).toBe("p1");
    });
  });

  describe("initializeState", () => {
    it("creates a new state with defaults", () => {
      const state = projectStateService.initializeState("p1");
      expect(state.projectId).toBe("p1");
      expect(state.features).toEqual([]);
      expect(state.changes).toEqual([]);
      expect(state.health.renders).toBe(false);
      expect(state.health.errors).toEqual([]);
      expect(state.totalGenerations).toBe(0);
      expect(state.totalRefinements).toBe(0);
      expect(state.currentCodeHash).toBe("");
      expect(state.summary).toContain("initialized");
    });

    it("returns existing state if already initialized", () => {
      const first = projectStateService.initializeState("p1");
      const second = projectStateService.initializeState("p1");
      expect(first).toBe(second);
    });
  });

  describe("recordGeneration", () => {
    it("increments totalGenerations", () => {
      projectStateService.initializeState("p1");
      const state = projectStateService.recordGeneration("p1", "gen1", "console.log('hi')", ["Nav"], true);
      expect(state.totalGenerations).toBe(1);
    });

    it("adds a change entry", () => {
      const state = projectStateService.recordGeneration("p1", "gen1", "code", ["Nav"], true);
      expect(state.changes).toHaveLength(1);
      expect(state.changes[0].type).toBe("generation");
      expect(state.changes[0].description).toBe("gen1");
      expect(state.changes[0].successful).toBe(true);
    });

    it("creates new feature entries for detected features", () => {
      const state = projectStateService.recordGeneration("p1", "gen", "code", ["Search", "Auth"], true);
      expect(state.features).toHaveLength(2);
      expect(state.features.map(f => f.name)).toEqual(["Search", "Auth"]);
      expect(state.features[0].status).toBe("built");
    });

    it("marks existing feature as built on success", () => {
      projectStateService.recordGeneration("p1", "gen1", "code", ["Nav"], false);
      const state = projectStateService.recordGeneration("p1", "gen2", "code", ["Nav"], true);
      expect(state.features.find(f => f.name === "Nav")!.status).toBe("built");
    });

    it("marks existing feature as broken on failure", () => {
      projectStateService.recordGeneration("p1", "gen1", "code", ["Nav"], true);
      const state = projectStateService.recordGeneration("p1", "gen2", "code", ["Nav"], false);
      expect(state.features.find(f => f.name === "Nav")!.status).toBe("broken");
    });

    it("auto-initializes state if project does not exist", () => {
      const state = projectStateService.recordGeneration("new-proj", "gen", "code", [], true);
      expect(state.projectId).toBe("new-proj");
      expect(state.totalGenerations).toBe(1);
    });

    it("trims changes to 50", () => {
      projectStateService.initializeState("p1");
      for (let i = 0; i < 55; i++) {
        projectStateService.recordGeneration("p1", `gen${i}`, "code", [], true);
      }
      const state = projectStateService.getState("p1")!;
      expect(state.changes.length).toBeLessThanOrEqual(50);
    });

    it("updates currentCodeHash", () => {
      const state = projectStateService.recordGeneration("p1", "gen", "some code", [], true);
      expect(state.currentCodeHash).not.toBe("");
    });

    it("feature matching is case-insensitive", () => {
      projectStateService.recordGeneration("p1", "gen", "code", ["Nav"], true);
      const state = projectStateService.recordGeneration("p1", "gen2", "code", ["nav"], true);
      expect(state.features).toHaveLength(1);
    });
  });

  describe("recordRefinement", () => {
    it("increments totalRefinements", () => {
      projectStateService.initializeState("p1");
      const state = projectStateService.recordRefinement("p1", "ref1", 10, [], true);
      expect(state.totalRefinements).toBe(1);
    });

    it("adds a change entry of type refinement", () => {
      const state = projectStateService.recordRefinement("p1", "ref1", 15, [], true);
      expect(state.changes[0].type).toBe("refinement");
      expect(state.changes[0].linesChanged).toBe(15);
    });

    it("updates existing feature status to modified on success", () => {
      projectStateService.recordGeneration("p1", "gen", "code", ["Nav"], true);
      const state = projectStateService.recordRefinement("p1", "ref", 5, ["Nav"], true);
      expect(state.features.find(f => f.name === "Nav")!.status).toBe("modified");
    });

    it("updates existing feature status to broken on failure", () => {
      projectStateService.recordGeneration("p1", "gen", "code", ["Nav"], true);
      const state = projectStateService.recordRefinement("p1", "ref", 5, ["Nav"], false);
      expect(state.features.find(f => f.name === "Nav")!.status).toBe("broken");
    });

    it("trims changes to 50", () => {
      projectStateService.initializeState("p1");
      for (let i = 0; i < 55; i++) {
        projectStateService.recordRefinement("p1", `ref${i}`, 1, [], true);
      }
      const state = projectStateService.getState("p1")!;
      expect(state.changes.length).toBeLessThanOrEqual(50);
    });
  });

  describe("updateHealth", () => {
    it("does nothing if project not found", () => {
      expect(() => projectStateService.updateHealth("unknown", { renders: true })).not.toThrow();
    });

    it("merges health data", () => {
      projectStateService.initializeState("p1");
      projectStateService.updateHealth("p1", { renders: true, warnings: ["w1"] });
      const state = projectStateService.getState("p1")!;
      expect(state.health.renders).toBe(true);
      expect(state.health.warnings).toEqual(["w1"]);
      expect(state.health.lastCheckedAt).toBeGreaterThan(0);
    });
  });

  describe("markFeatureBroken", () => {
    it("does nothing if project not found", () => {
      expect(() => projectStateService.markFeatureBroken("unknown", "Nav", "err")).not.toThrow();
    });

    it("marks feature as broken and adds error", () => {
      projectStateService.recordGeneration("p1", "gen", "code", ["Nav"], true);
      projectStateService.markFeatureBroken("p1", "Nav", "render failed");
      const state = projectStateService.getState("p1")!;
      expect(state.features.find(f => f.name === "Nav")!.status).toBe("broken");
      expect(state.health.errors).toContain("render failed");
    });

    it("trims errors to 20", () => {
      projectStateService.initializeState("p1");
      for (let i = 0; i < 25; i++) {
        projectStateService.markFeatureBroken("p1", "missing", `err${i}`);
      }
      const state = projectStateService.getState("p1")!;
      expect(state.health.errors.length).toBeLessThanOrEqual(20);
    });
  });

  describe("getContextForRefinement", () => {
    it("returns empty string for unknown project", () => {
      expect(projectStateService.getContextForRefinement("unknown")).toBe("");
    });

    it("includes generation and refinement counts", () => {
      projectStateService.recordGeneration("p1", "gen", "code", [], true);
      projectStateService.recordRefinement("p1", "ref", 5, [], true);
      const ctx = projectStateService.getContextForRefinement("p1");
      expect(ctx).toContain("Generations: 1");
      expect(ctx).toContain("Refinements: 1");
    });

    it("lists working and broken features", () => {
      projectStateService.recordGeneration("p1", "g1", "code", ["Nav"], true);
      projectStateService.recordGeneration("p1", "g2", "code", ["Auth"], false);
      projectStateService.markFeatureBroken("p1", "Auth", "err");
      const ctx = projectStateService.getContextForRefinement("p1");
      expect(ctx).toContain("Nav");
      expect(ctx).toContain("BROKEN");
    });

    it("includes recent changes", () => {
      projectStateService.recordGeneration("p1", "build homepage", "code", [], true);
      const ctx = projectStateService.getContextForRefinement("p1");
      expect(ctx).toContain("build homepage");
    });
  });

  describe("detectFeaturesFromCode", () => {
    it("detects navigation", () => {
      const features = projectStateService.detectFeaturesFromCode("<nav>Hello</nav>");
      expect(features).toContain("Navigation");
    });

    it("detects authentication", () => {
      const features = projectStateService.detectFeaturesFromCode("const login = () => {}");
      expect(features).toContain("Authentication");
    });

    it("detects multiple features", () => {
      const code = `
        <nav>Menu</nav>
        <form onSubmit={handleSubmit}>
          <input type="search" />
        </form>
      `;
      const features = projectStateService.detectFeaturesFromCode(code);
      expect(features).toContain("Navigation");
      expect(features).toContain("Form");
      expect(features).toContain("Search");
    });

    it("returns empty for featureless code", () => {
      const features = projectStateService.detectFeaturesFromCode("const x = 1;");
      expect(features).toEqual([]);
    });
  });

  describe("destroy", () => {
    it("clears all state", () => {
      projectStateService.initializeState("p1");
      projectStateService.destroy();
      expect(projectStateService.getState("p1")).toBeUndefined();
    });
  });
});
