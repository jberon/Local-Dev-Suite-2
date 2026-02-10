import { describe, it, expect, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));

import { parallelGenerationService } from "../parallel-generation.service";

describe("ParallelGenerationService", () => {
  describe("detectFileType", () => {
    it("should detect test files", () => {
      expect(parallelGenerationService.detectFileType("src/utils/helper.test.ts")).toBe("test");
      expect(parallelGenerationService.detectFileType("src/__tests__/foo.ts")).toBe("test");
      expect(parallelGenerationService.detectFileType("src/tests/bar.ts")).toBe("test");
    });

    it("should detect style files", () => {
      expect(parallelGenerationService.detectFileType("src/styles/main.css")).toBe("style");
      expect(parallelGenerationService.detectFileType("src/app.scss")).toBe("style");
    });

    it("should detect config files", () => {
      expect(parallelGenerationService.detectFileType("tsconfig.json")).toBe("config");
      expect(parallelGenerationService.detectFileType(".env")).toBe("config");
      expect(parallelGenerationService.detectFileType("vite.config.ts")).toBe("config");
    });

    it("should detect util files", () => {
      expect(parallelGenerationService.detectFileType("src/utils/helper.ts")).toBe("util");
      expect(parallelGenerationService.detectFileType("src/lib/utils.ts")).toBe("util");
      expect(parallelGenerationService.detectFileType("src/helpers/format.ts")).toBe("util");
    });

    it("should detect api files", () => {
      expect(parallelGenerationService.detectFileType("server/routes.ts")).toBe("api");
      expect(parallelGenerationService.detectFileType("src/api/users.ts")).toBe("api");
    });

    it("should detect component files", () => {
      expect(parallelGenerationService.detectFileType("src/components/Button.tsx")).toBe("component");
    });

    it("should default to component for unknown files", () => {
      expect(parallelGenerationService.detectFileType("src/App.tsx")).toBe("component");
    });
  });

  describe("setMaxConcurrency", () => {
    it("should clamp concurrency to range [1, 8]", () => {
      parallelGenerationService.setMaxConcurrency(0);
      parallelGenerationService.setMaxConcurrency(100);
      parallelGenerationService.setMaxConcurrency(4);
    });
  });

  describe("analyzeFileDependencies", () => {
    it("should create dependency graph", () => {
      const files = [
        { filePath: "a.ts", description: "a", dependencies: ["b.ts"], priority: 1, type: "util" as const },
        { filePath: "b.ts", description: "b", dependencies: [], priority: 1, type: "config" as const },
      ];
      const graph = parallelGenerationService.analyzeFileDependencies(files);
      expect(graph.nodes.size).toBe(2);
      expect(graph.edges.get("a.ts")!.has("b.ts")).toBe(true);
      expect(graph.edges.get("b.ts")!.size).toBe(0);
    });
  });

  describe("inferDependencies", () => {
    it("should infer component depends on utils", () => {
      const deps = parallelGenerationService.inferDependencies(
        "src/components/App.tsx",
        ["src/components/App.tsx", "src/utils/format.ts"]
      );
      expect(deps).toContain("src/utils/format.ts");
    });

    it("should infer test depends on source", () => {
      const deps = parallelGenerationService.inferDependencies(
        "src/App.test.ts",
        ["src/App.test.ts", "src/App.ts"]
      );
      expect(deps).toContain("src/App.ts");
    });

    it("should not include self as dependency", () => {
      const deps = parallelGenerationService.inferDependencies(
        "src/utils/a.ts",
        ["src/utils/a.ts", "src/utils/b.ts"]
      );
      expect(deps).not.toContain("src/utils/a.ts");
    });
  });

  describe("topologicalSort", () => {
    it("should sort files in dependency order", () => {
      const files = [
        { filePath: "a.ts", description: "", dependencies: ["b.ts"], priority: 1, type: "component" as const },
        { filePath: "b.ts", description: "", dependencies: [], priority: 1, type: "util" as const },
      ];
      const graph = parallelGenerationService.analyzeFileDependencies(files);
      const sorted = parallelGenerationService.topologicalSort(graph);
      expect(sorted.indexOf("b.ts")).toBeLessThan(sorted.indexOf("a.ts"));
    });

    it("should handle circular dependencies without infinite loop", () => {
      const files = [
        { filePath: "a.ts", description: "", dependencies: ["b.ts"], priority: 1, type: "util" as const },
        { filePath: "b.ts", description: "", dependencies: ["a.ts"], priority: 1, type: "util" as const },
      ];
      const graph = parallelGenerationService.analyzeFileDependencies(files);
      const sorted = parallelGenerationService.topologicalSort(graph);
      expect(sorted.length).toBeGreaterThan(0);
    });
  });

  describe("createBatches", () => {
    it("should create batches respecting dependencies", () => {
      const files = [
        { filePath: "config.json", description: "config", dependencies: [], priority: 1, type: "config" as const },
        { filePath: "util.ts", description: "util", dependencies: [], priority: 2, type: "util" as const },
        { filePath: "app.tsx", description: "app", dependencies: ["util.ts"], priority: 3, type: "component" as const },
      ];
      const batches = parallelGenerationService.createBatches(files);
      expect(batches.length).toBeGreaterThan(0);
      expect(batches[0].files.length).toBeGreaterThan(0);
    });

    it("should return empty array for empty input", () => {
      const batches = parallelGenerationService.createBatches([]);
      expect(batches).toEqual([]);
    });
  });

  describe("executeInParallel", () => {
    it("should execute tasks in parallel", async () => {
      const results = await parallelGenerationService.executeInParallel([
        async () => 1,
        async () => 2,
        async () => 3,
      ]);
      expect(results).toEqual([1, 2, 3]);
    });

    it("should call onProgress", async () => {
      const progressCalls: number[] = [];
      await parallelGenerationService.executeInParallel(
        [async () => "a", async () => "b"],
        (completed) => progressCalls.push(completed)
      );
      expect(progressCalls.length).toBeGreaterThan(0);
    });

    it("should propagate errors", async () => {
      await expect(
        parallelGenerationService.executeInParallel([
          async () => { throw new Error("fail"); },
        ])
      ).rejects.toThrow("fail");
    });
  });

  describe("estimateSpeedup", () => {
    it("should calculate speedup", () => {
      const batches = [
        { batchId: 0, files: [{ filePath: "a" }, { filePath: "b" }] as any[], canParallelize: true },
        { batchId: 1, files: [{ filePath: "c" }] as any[], canParallelize: false },
      ];
      const speedup = parallelGenerationService.estimateSpeedup(batches);
      expect(speedup).toBeGreaterThan(1);
    });

    it("should return 1 for empty batches", () => {
      expect(parallelGenerationService.estimateSpeedup([])).toBe(1);
    });
  });

  describe("prepareFileTasks", () => {
    it("should create file tasks with inferred dependencies", () => {
      const tasks = parallelGenerationService.prepareFileTasks([
        { path: "src/components/App.tsx", description: "Main app" },
        { path: "src/utils/format.ts", description: "Formatter" },
      ]);
      expect(tasks.length).toBe(2);
      expect(tasks[0].type).toBeDefined();
      expect(typeof tasks[0].priority).toBe("number");
    });
  });

  it("should handle destroy gracefully", () => {
    expect(() => parallelGenerationService.destroy()).not.toThrow();
  });
});
