import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../db", () => ({ db: null }));

vi.mock("../unified-autofix.service", () => ({
  unifiedAutoFixService: {
    validateAndFix: vi.fn(() => ({ wasFixed: false, errorsFound: 0, errorsFixed: 0 })),
  },
}));

import { hooksService } from "../hooks.service";

describe("HooksService", () => {
  let service: typeof hooksService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = hooksService;
    service.destroy();
  });

  describe("getHooks", () => {
    it("should return default hooks for new project", () => {
      const hooks = service.getHooks("new-project");
      expect(hooks.projectId).toBe("new-project");
      expect(hooks.hooks.length).toBeGreaterThan(0);
      expect(hooks.executionHistory).toEqual([]);
    });

    it("should return same hooks on subsequent calls", () => {
      const h1 = service.getHooks("proj1");
      const h2 = service.getHooks("proj1");
      expect(h1).toEqual(h2);
    });
  });

  describe("addHook", () => {
    it("should add a hook to a project", () => {
      const hook = service.addHook("proj1", "post-generation", {
        type: "log",
        description: "Log after generation",
      });

      expect(hook).toHaveProperty("id");
      expect(hook.event).toBe("post-generation");
      expect(hook.action.type).toBe("log");
      expect(hook.enabled).toBe(true);

      const hooks = service.getHooks("proj1");
      expect(hooks.hooks.some((h: any) => h.id === hook.id)).toBe(true);
    });
  });

  describe("removeHook", () => {
    it("should remove an existing hook", () => {
      const hook = service.addHook("proj1", "on-error", { type: "log", description: "test" });
      const result = service.removeHook("proj1", hook.id);
      expect(result).toBe(true);

      const hooks = service.getHooks("proj1");
      expect(hooks.hooks.some((h: any) => h.id === hook.id)).toBe(false);
    });

    it("should return false for nonexistent hook", () => {
      service.getHooks("proj1");
      expect(service.removeHook("proj1", "fake-id")).toBe(false);
    });

    it("should return false for nonexistent project", () => {
      expect(service.removeHook("nonexistent", "fake-id")).toBe(false);
    });
  });

  describe("toggleHook", () => {
    it("should toggle a hook's enabled state", () => {
      const hook = service.addHook("proj1", "pre-deploy", { type: "validate", description: "test" });
      expect(service.toggleHook("proj1", hook.id, false)).toBe(true);

      const hooks = service.getHooks("proj1");
      const toggled = hooks.hooks.find((h: any) => h.id === hook.id);
      expect(toggled!.enabled).toBe(false);
    });

    it("should return false for nonexistent hook", () => {
      service.getHooks("proj1");
      expect(service.toggleHook("proj1", "fake", true)).toBe(false);
    });

    it("should return false for nonexistent project", () => {
      expect(service.toggleHook("nonexistent", "fake", true)).toBe(false);
    });
  });

  describe("fireHooks", () => {
    it("should return empty array when no hooks match event", async () => {
      const allHooks = service.getHooks("fire-proj");
      for (const h of allHooks.hooks) {
        h.enabled = false;
      }
      const results = await service.fireHooks("fire-proj", "post-test", {});
      expect(results).toEqual([]);
    });

    it("should fire log hook successfully", async () => {
      service.addHook("proj2", "post-test", { type: "log", description: "test log" });
      const results = await service.fireHooks("proj2", "post-test", {});
      const logResult = results.find((r: any) => r.action === "log");
      expect(logResult).toBeDefined();
      expect(logResult!.success).toBe(true);
    });

    it("should fire validate hook", async () => {
      service.addHook("proj3", "on-error", { type: "validate", description: "validate" });
      const results = await service.fireHooks("proj3", "on-error", { code: "const x = 1;" });
      expect(results.length).toBeGreaterThan(0);
    });

    it("should fire check-todos hook", async () => {
      service.addHook("proj4", "post-test", { type: "check-todos", description: "check" });
      const results = await service.fireHooks("proj4", "post-test", { code: "// TODO: fix this" });
      const todoResult = results.find((r: any) => r.action === "check-todos");
      expect(todoResult).toBeDefined();
    });

    it("should fire health-check hook", async () => {
      service.addHook("proj5", "post-test", { type: "health-check", description: "health" });
      const results = await service.fireHooks("proj5", "post-test", {});
      const healthResult = results.find((r: any) => r.action === "health-check");
      expect(healthResult).toBeDefined();
      expect(healthResult!.success).toBe(true);
    });

    it("should fire regenerate-tests hook", async () => {
      service.addHook("proj6", "post-test", { type: "regenerate-tests", description: "regen" });
      const results = await service.fireHooks("proj6", "post-test", { code: '<button onClick={fn}>Click</button>' });
      const regenResult = results.find((r: any) => r.action === "regenerate-tests");
      expect(regenResult).toBeDefined();
      expect(regenResult!.success).toBe(true);
    });

    it("should fire custom-check hook with pattern", async () => {
      service.addHook("proj7", "post-test", {
        type: "custom-check",
        description: "custom",
        config: { pattern: "import React", shouldExist: true },
      });
      const results = await service.fireHooks("proj7", "post-test", { code: "import React from 'react';" });
      const customResult = results.find((r: any) => r.action === "custom-check");
      expect(customResult).toBeDefined();
      expect(customResult!.success).toBe(true);
    });

    it("should fire auto-fix hook", async () => {
      service.addHook("proj8", "post-test", { type: "auto-fix", description: "auto fix" });
      const results = await service.fireHooks("proj8", "post-test", { code: "x".repeat(100) });
      const fixResult = results.find((r: any) => r.action === "auto-fix");
      expect(fixResult).toBeDefined();
    });

    it("should store execution history", async () => {
      service.addHook("proj9", "post-test", { type: "log", description: "log" });
      await service.fireHooks("proj9", "post-test", {});

      const history = service.getExecutionHistory("proj9");
      expect(history.length).toBeGreaterThan(0);
    });
  });

  describe("getExecutionHistory", () => {
    it("should return empty for unknown project", () => {
      expect(service.getExecutionHistory("unknown")).toEqual([]);
    });

    it("should respect limit parameter", async () => {
      service.addHook("proj10", "post-test", { type: "log", description: "log0" });
      service.addHook("proj10", "post-test", { type: "log", description: "log1" });
      service.addHook("proj10", "post-test", { type: "log", description: "log2" });
      service.addHook("proj10", "post-test", { type: "log", description: "log3" });
      service.addHook("proj10", "post-test", { type: "log", description: "log4" });
      await service.fireHooks("proj10", "post-test", {});
      const history = service.getExecutionHistory("proj10", 2);
      expect(history.length).toBeLessThanOrEqual(2);
    });
  });

  describe("validate hook checks", () => {
    it("should flag many console.logs", async () => {
      service.addHook("v1", "post-test", { type: "validate", description: "val" });
      const code = Array(10).fill("console.log('test');").join("\n");
      const results = await service.fireHooks("v1", "post-test", { code });
      const valResult = results.find((r: any) => r.action === "validate");
      expect(valResult!.success).toBe(false);
    });

    it("should pass clean code", async () => {
      service.addHook("v2", "post-test", { type: "validate", description: "val" });
      const results = await service.fireHooks("v2", "post-test", { code: "const x = 1;" });
      const valResult = results.find((r: any) => r.action === "validate");
      expect(valResult!.success).toBe(true);
    });
  });

  describe("custom-check edge cases", () => {
    it("should fail when no pattern provided", async () => {
      service.addHook("c1", "post-test", { type: "custom-check", description: "no pattern", config: {} });
      const results = await service.fireHooks("c1", "post-test", { code: "anything" });
      const result = results.find((r: any) => r.action === "custom-check");
      expect(result!.success).toBe(false);
    });

    it("should handle invalid regex pattern", async () => {
      service.addHook("c2", "post-test", { type: "custom-check", description: "bad regex", config: { pattern: "[invalid" } });
      const results = await service.fireHooks("c2", "post-test", { code: "anything" });
      const result = results.find((r: any) => r.action === "custom-check");
      expect(result!.success).toBe(false);
    });
  });

  describe("destroy", () => {
    it("should clear all project hooks", () => {
      service.getHooks("proj1");
      service.destroy();
      const freshHooks = service.getHooks("proj1");
      expect(freshHooks.executionHistory).toEqual([]);
    });
  });
});
