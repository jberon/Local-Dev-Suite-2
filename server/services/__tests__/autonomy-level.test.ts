import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: Function) => fn(),
}));

import { autonomyLevelService } from "../autonomy-level.service";

describe("AutonomyLevelService", () => {
  beforeEach(() => {
    autonomyLevelService.destroy();
  });

  describe("setLevel / getLevel", () => {
    it("defaults to medium", () => {
      expect(autonomyLevelService.getLevel()).toBe("medium");
    });

    it("sets global level", () => {
      autonomyLevelService.setLevel("high");
      expect(autonomyLevelService.getLevel()).toBe("high");
      autonomyLevelService.setLevel("medium");
    });

    it("sets project-specific level", () => {
      autonomyLevelService.setLevel("low", "proj-1");
      expect(autonomyLevelService.getLevel("proj-1")).toBe("low");
      expect(autonomyLevelService.getLevel()).toBe("medium");
    });

    it("falls back to global when project has no override", () => {
      autonomyLevelService.setLevel("max");
      expect(autonomyLevelService.getLevel("unknown-proj")).toBe("max");
      autonomyLevelService.setLevel("medium");
    });
  });

  describe("getConfig", () => {
    it("returns config for default medium level", () => {
      const config = autonomyLevelService.getConfig();
      expect(config.level).toBe("medium");
      expect(config.confirmBeforeEdit).toBe(false);
      expect(config.confirmBeforeDelete).toBe(true);
      expect(config.autoRunTests).toBe(true);
      expect(config.maxAutoRetries).toBe(2);
    });

    it("returns low config", () => {
      autonomyLevelService.setLevel("low");
      const config = autonomyLevelService.getConfig();
      expect(config.confirmBeforeEdit).toBe(true);
      expect(config.maxAutoRetries).toBe(0);
      autonomyLevelService.setLevel("medium");
    });

    it("merges custom config", () => {
      autonomyLevelService.setCustomConfig("proj-1", { maxAutoRetries: 99 });
      const config = autonomyLevelService.getConfig("proj-1");
      expect(config.maxAutoRetries).toBe(99);
      expect(config.level).toBe("medium");
    });
  });

  describe("canPerformAction", () => {
    it("requires approval for actions in requireApprovalFor list", () => {
      autonomyLevelService.setLevel("low");
      const result = autonomyLevelService.canPerformAction("file-edit");
      expect(result.allowed).toBe(true);
      expect(result.requiresApproval).toBe(true);
      autonomyLevelService.setLevel("medium");
    });

    it("requires approval for file-delete when confirmBeforeDelete is true", () => {
      const result = autonomyLevelService.canPerformAction("file-delete");
      expect(result.requiresApproval).toBe(true);
    });

    it("requires approval for package-install when confirmBeforeInstall is true", () => {
      const result = autonomyLevelService.canPerformAction("package-install");
      expect(result.requiresApproval).toBe(true);
    });

    it("allows action without approval at max level", () => {
      autonomyLevelService.setLevel("max");
      const result = autonomyLevelService.canPerformAction("file-edit");
      expect(result.allowed).toBe(true);
      expect(result.requiresApproval).toBe(false);
      autonomyLevelService.setLevel("medium");
    });
  });

  describe("logAction / getActionLog", () => {
    it("logs and retrieves actions", () => {
      autonomyLevelService.logAction("proj-1", "file-edit", true, true);
      autonomyLevelService.logAction("proj-2", "file-delete", false, false);
      const log = autonomyLevelService.getActionLog();
      expect(log.length).toBe(2);
    });

    it("filters by project", () => {
      autonomyLevelService.logAction("proj-1", "file-edit", true, true);
      autonomyLevelService.logAction("proj-2", "file-delete", false, false);
      const log = autonomyLevelService.getActionLog("proj-1");
      expect(log.length).toBe(1);
      expect(log[0].projectId).toBe("proj-1");
    });

    it("respects limit", () => {
      for (let i = 0; i < 10; i++) {
        autonomyLevelService.logAction("proj-1", "action", true, true);
      }
      const log = autonomyLevelService.getActionLog(undefined, 3);
      expect(log.length).toBe(3);
    });

    it("trims log when exceeding 1000 entries", () => {
      for (let i = 0; i < 1010; i++) {
        autonomyLevelService.logAction("proj-1", "action", true, true);
      }
      const log = autonomyLevelService.getActionLog();
      expect(log.length).toBeLessThanOrEqual(500);
    });
  });

  describe("session management", () => {
    it("starts and checks active session", () => {
      autonomyLevelService.startSession("proj-1");
      expect(autonomyLevelService.isSessionActive("proj-1")).toBe(true);
    });

    it("returns false for unknown session", () => {
      expect(autonomyLevelService.isSessionActive("unknown")).toBe(false);
    });

    it("returns 0 time remaining for unknown session", () => {
      expect(autonomyLevelService.getSessionTimeRemaining("unknown")).toBe(0);
    });

    it("returns positive time remaining for active session", () => {
      autonomyLevelService.startSession("proj-1");
      const remaining = autonomyLevelService.getSessionTimeRemaining("proj-1");
      expect(remaining).toBeGreaterThan(0);
    });

    it("ends session", () => {
      autonomyLevelService.startSession("proj-1");
      autonomyLevelService.endSession("proj-1");
      expect(autonomyLevelService.isSessionActive("proj-1")).toBe(false);
    });
  });

  describe("getBehavior", () => {
    it("returns behavior for medium level", () => {
      const behavior = autonomyLevelService.getBehavior();
      expect(behavior.pausePoints).toContain("file-delete");
      expect(behavior.autoActions).toContain("run-tests");
      expect(behavior.blockedActions).toEqual([]);
    });

    it("returns blocked actions for low level", () => {
      autonomyLevelService.setLevel("low");
      const behavior = autonomyLevelService.getBehavior();
      expect(behavior.blockedActions).toContain("batch-operations");
      expect(behavior.blockedActions).toContain("recursive-edits");
      autonomyLevelService.setLevel("medium");
    });

    it("returns auto actions for high level", () => {
      autonomyLevelService.setLevel("high");
      const behavior = autonomyLevelService.getBehavior();
      expect(behavior.autoActions).toContain("auto-fix-errors");
      expect(behavior.autoActions).toContain("self-testing-loop");
      autonomyLevelService.setLevel("medium");
    });
  });

  describe("helper methods", () => {
    it("shouldAutoFix returns false for medium", () => {
      expect(autonomyLevelService.shouldAutoFix()).toBe(false);
    });

    it("shouldAutoTest returns true for medium", () => {
      expect(autonomyLevelService.shouldAutoTest()).toBe(true);
    });

    it("shouldSelfTest returns false for medium", () => {
      expect(autonomyLevelService.shouldSelfTest()).toBe(false);
    });

    it("getMaxRetries returns correct value", () => {
      expect(autonomyLevelService.getMaxRetries()).toBe(2);
    });
  });

  describe("getStats", () => {
    it("returns statistics", () => {
      const stats = autonomyLevelService.getStats();
      expect(stats.globalLevel).toBe("medium");
      expect(stats.projectCount).toBe(0);
      expect(stats.activeSessions).toBe(0);
      expect(stats.totalActions).toBe(0);
      expect(stats.autoApprovedActions).toBe(0);
    });

    it("counts auto-approved actions", () => {
      autonomyLevelService.logAction("proj-1", "action", true, true);
      autonomyLevelService.logAction("proj-1", "action", false, false);
      const stats = autonomyLevelService.getStats();
      expect(stats.totalActions).toBe(2);
      expect(stats.autoApprovedActions).toBe(1);
    });
  });

  describe("getAllLevels", () => {
    it("returns all 4 levels", () => {
      const levels = autonomyLevelService.getAllLevels();
      expect(levels.length).toBe(4);
      expect(levels.map(l => l.level)).toEqual(["low", "medium", "high", "max"]);
    });
  });

  describe("destroy", () => {
    it("clears all state", () => {
      autonomyLevelService.setLevel("high", "proj-1");
      autonomyLevelService.startSession("proj-1");
      autonomyLevelService.logAction("proj-1", "x", true, true);
      autonomyLevelService.destroy();
      expect(autonomyLevelService.getStats().projectCount).toBe(0);
      expect(autonomyLevelService.getStats().activeSessions).toBe(0);
      expect(autonomyLevelService.getStats().totalActions).toBe(0);
    });
  });
});
