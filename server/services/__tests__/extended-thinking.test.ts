import { describe, it, expect, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));

import { extendedThinkingService } from "../extended-thinking.service";

describe("ExtendedThinkingService", () => {
  describe("setMode / getMode", () => {
    it("should default to standard mode", () => {
      expect(extendedThinkingService.getMode()).toBe("standard");
    });

    it("should set global mode", () => {
      extendedThinkingService.setMode("extended");
      expect(extendedThinkingService.getMode()).toBe("extended");
      extendedThinkingService.setMode("standard");
    });

    it("should set project-specific mode", () => {
      extendedThinkingService.setMode("deep", "proj-1");
      expect(extendedThinkingService.getMode("proj-1")).toBe("deep");
      expect(extendedThinkingService.getMode("proj-other")).not.toBe("deep");
    });
  });

  describe("getConfig", () => {
    it("should return standard config by default", () => {
      const config = extendedThinkingService.getConfig();
      expect(config.mode).toBe("standard");
      expect(config.maxSteps).toBe(3);
    });

    it("should return extended config for extended mode", () => {
      extendedThinkingService.setMode("extended", "proj-ext");
      const config = extendedThinkingService.getConfig("proj-ext");
      expect(config.mode).toBe("extended");
      expect(config.maxSteps).toBe(7);
    });

    it("should return deep config for deep mode", () => {
      extendedThinkingService.setMode("deep", "proj-deep");
      const config = extendedThinkingService.getConfig("proj-deep");
      expect(config.mode).toBe("deep");
      expect(config.maxSteps).toBe(15);
    });

    it("should merge custom config", () => {
      extendedThinkingService.setCustomConfig("proj-custom", { maxSteps: 20 });
      const config = extendedThinkingService.getConfig("proj-custom");
      expect(config.maxSteps).toBe(20);
    });
  });

  describe("shouldTriggerExtended", () => {
    it("should not trigger for simple prompts", () => {
      const result = extendedThinkingService.shouldTriggerExtended("fix typo");
      expect(result.shouldTrigger).toBe(false);
      expect(result.suggestedMode).toBe("standard");
    });

    it("should trigger for complex prompts with indicators", () => {
      const result = extendedThinkingService.shouldTriggerExtended(
        "refactor entire architecture and design system with complex migration"
      );
      expect(result.shouldTrigger).toBe(true);
      expect(result.reason).toBeDefined();
    });

    it("should trigger on loop detection", () => {
      const pid = "loop-test-proj";
      extendedThinkingService.setMode("standard", pid);
      for (let i = 0; i < 5; i++) {
        extendedThinkingService.incrementLoopCount(pid);
      }
      const result = extendedThinkingService.shouldTriggerExtended("simple task", pid);
      expect(result.shouldTrigger).toBe(true);
      expect(result.reason).toContain("Loop");
      extendedThinkingService.resetLoopCount(pid);
    });
  });

  describe("analyzeComplexity", () => {
    it("should return low score for short simple prompt", () => {
      const result = extendedThinkingService.analyzeComplexity("fix button");
      expect(result.score).toBeLessThan(0.5);
    });

    it("should return higher score for technical prompt", () => {
      const result = extendedThinkingService.analyzeComplexity(
        "Build an api with database authentication and cache with websocket and graphql microservice container deployment. First do this, then that, after that, finally step complete. Maybe possibly might?"
      );
      expect(result.score).toBeGreaterThan(0.3);
      expect(result.factors.length).toBeGreaterThan(0);
    });
  });

  describe("session management", () => {
    it("should start a session", () => {
      const session = extendedThinkingService.startSession("proj-s", "Build something");
      expect(session.id).toBeDefined();
      expect(session.projectId).toBe("proj-s");
      expect(session.steps).toEqual([]);
    });

    it("should add steps to a session", () => {
      const session = extendedThinkingService.startSession("proj-s2", "Build");
      const step = extendedThinkingService.addStep(session.id, "analyze", "Analyzing the problem in detail and checking all requirements", ["insight1"]);
      expect(step).not.toBeNull();
      expect(step!.type).toBe("analyze");
      expect(step!.insights).toContain("insight1");
    });

    it("should return null when max steps reached", () => {
      const session = extendedThinkingService.startSession("proj-s3", "Task", "standard");
      for (let i = 0; i < 3; i++) {
        extendedThinkingService.addStep(session.id, "analyze", "x".repeat(60));
      }
      const overflow = extendedThinkingService.addStep(session.id, "conclude", "done");
      expect(overflow).toBeNull();
    });

    it("should return null for nonexistent session", () => {
      expect(extendedThinkingService.addStep("bad-id", "analyze", "x")).toBeNull();
    });

    it("should complete a session", () => {
      const session = extendedThinkingService.startSession("proj-s4", "Task");
      const completed = extendedThinkingService.completeSession(session.id, "Done", 0.9);
      expect(completed).not.toBeNull();
      expect(completed!.confidence).toBe(0.9);
      expect(completed!.conclusion).toBe("Done");
      expect(completed!.endTime).toBeDefined();
    });

    it("should clamp confidence to [0, 1]", () => {
      const session = extendedThinkingService.startSession("proj-s5", "Task");
      const completed = extendedThinkingService.completeSession(session.id, "Done", 5);
      expect(completed!.confidence).toBe(1);
    });

    it("should return null completing nonexistent session", () => {
      expect(extendedThinkingService.completeSession("bad-id", "x", 0.5)).toBeNull();
    });

    it("should get session by id", () => {
      const session = extendedThinkingService.startSession("proj-s6", "Task");
      expect(extendedThinkingService.getSession(session.id)).not.toBeNull();
      expect(extendedThinkingService.getSession("nonexistent")).toBeNull();
    });

    it("should get project sessions", () => {
      extendedThinkingService.startSession("proj-get", "Task1");
      extendedThinkingService.startSession("proj-get", "Task2");
      const sessions = extendedThinkingService.getProjectSessions("proj-get");
      expect(sessions.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe("loopCounts", () => {
    it("should increment and detect loops", () => {
      const pid = "loop-proj";
      extendedThinkingService.resetLoopCount(pid);
      expect(extendedThinkingService.detectLoopPattern(pid)).toBe(false);
      for (let i = 0; i < 3; i++) {
        extendedThinkingService.incrementLoopCount(pid);
      }
      expect(extendedThinkingService.detectLoopPattern(pid)).toBe(true);
    });

    it("should reset loop count", () => {
      const pid = "loop-reset";
      extendedThinkingService.incrementLoopCount(pid);
      extendedThinkingService.incrementLoopCount(pid);
      extendedThinkingService.resetLoopCount(pid);
      expect(extendedThinkingService.detectLoopPattern(pid)).toBe(false);
    });
  });

  describe("generateThinkingPrompt", () => {
    it("should generate prompt for standard mode", () => {
      const session = extendedThinkingService.startSession("proj-p1", "Build app");
      const prompt = extendedThinkingService.generateThinkingPrompt(session);
      expect(prompt).toContain("Extended Thinking Analysis");
      expect(prompt).toContain("standard");
    });

    it("should include trigger reason if present", () => {
      const session = extendedThinkingService.startSession("proj-p2", "Build app", "extended", "High complexity");
      const prompt = extendedThinkingService.generateThinkingPrompt(session);
      expect(prompt).toContain("High complexity");
    });
  });

  describe("validateStep", () => {
    it("should validate a good step", () => {
      const result = extendedThinkingService.validateStep({
        id: "s1",
        type: "analyze",
        content: "This is a thorough analysis of the problem including multiple considerations and edge cases",
        duration: 100,
        insights: ["insight1", "insight2"],
        questions: [],
        timestamp: new Date(),
      });
      expect(result.valid).toBe(true);
      expect(result.canProceed).toBe(true);
      expect(result.confidence).toBeGreaterThan(0.4);
    });

    it("should flag brief content", () => {
      const result = extendedThinkingService.validateStep({
        id: "s2",
        type: "analyze",
        content: "Too short",
        duration: 100,
        insights: [],
        questions: [],
        timestamp: new Date(),
      });
      expect(result.issues).toContain("Step content is too brief for thorough analysis");
    });

    it("should flag TODO indicators", () => {
      const result = extendedThinkingService.validateStep({
        id: "s3",
        type: "analyze",
        content: "This analysis has a TODO placeholder that should not be here in the final output for completeness",
        duration: 100,
        insights: [],
        questions: [],
        timestamp: new Date(),
      });
      expect(result.issues.some(i => i.includes("TODO"))).toBe(true);
    });
  });

  describe("backtrackSession", () => {
    it("should remove steps after target index", () => {
      const session = extendedThinkingService.startSession("proj-bt", "Task", "extended");
      extendedThinkingService.addStep(session.id, "analyze", "a".repeat(60), ["i1"]);
      extendedThinkingService.addStep(session.id, "decompose", "b".repeat(60));
      extendedThinkingService.addStep(session.id, "synthesize", "c".repeat(60));
      const bt = extendedThinkingService.backtrackSession(session.id, 1);
      expect(bt).not.toBeNull();
      expect(bt!.steps.length).toBe(1);
    });

    it("should return null for nonexistent session", () => {
      expect(extendedThinkingService.backtrackSession("bad-id")).toBeNull();
    });

    it("should return null for session with no steps", () => {
      const session = extendedThinkingService.startSession("proj-bt2", "Task");
      expect(extendedThinkingService.backtrackSession(session.id)).toBeNull();
    });
  });

  describe("getStats", () => {
    it("should return stats object", () => {
      const stats = extendedThinkingService.getStats();
      expect(typeof stats.totalSessions).toBe("number");
      expect(typeof stats.activeSessions).toBe("number");
      expect(typeof stats.averageSteps).toBe("number");
      expect(typeof stats.averageConfidence).toBe("number");
    });
  });

  describe("getAllModes", () => {
    it("should return all three modes", () => {
      const modes = extendedThinkingService.getAllModes();
      expect(modes.length).toBe(3);
      expect(modes.map(m => m.mode)).toEqual(["standard", "extended", "deep"]);
    });
  });

  it("should handle destroy gracefully", () => {
    expect(() => extendedThinkingService.destroy()).not.toThrow();
  });
});
