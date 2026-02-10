import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { smartRetryService } from "../smart-retry.service";

describe("SmartRetryService", () => {
  beforeEach(() => {
    smartRetryService.destroy();
  });

  describe("detectFailureMode", () => {
    it("should detect empty output", () => {
      expect(smartRetryService.detectFailureMode("", "prompt")).toBe("empty-output");
      expect(smartRetryService.detectFailureMode("   ", "prompt")).toBe("empty-output");
      expect(smartRetryService.detectFailureMode("short", "prompt")).toBe("empty-output");
    });

    it("should detect syntax errors from unbalanced brackets", () => {
      const output = "function test() { if (true) { console.log('hello')";
      const result = smartRetryService.detectFailureMode(output, "prompt");
      expect(result).toBe("syntax-error");
    });

    it("should detect syntax errors from unbalanced quotes", () => {
      const output = 'const x = "hello world; const y = 2; return x;';
      const result = smartRetryService.detectFailureMode(output, "prompt");
      expect(result).toBe("syntax-error");
    });

    it("should detect incomplete output from unclosed code fence", () => {
      const output = "Here is the code for you to use in your project that solves the problem";
      const result = smartRetryService.detectFailureMode(output + " word", "tell me about something");
      expect(result).toBe("incomplete-output");
    });

    it("should detect wrong format when code is expected but not present", () => {
      const output = "I think we should consider using a database for this purpose and plan accordingly for the future of the project development.";
      const result = smartRetryService.detectFailureMode(output, "Generate a React component");
      expect(result).toBe("wrong-format");
    });

    it("should detect off-topic output", () => {
      const output = "The weather today is sunny and warm with a gentle breeze blowing from the west across the mountains.";
      const result = smartRetryService.detectFailureMode(output, "explain database schema for user authentication");
      expect(result).toBe("off-topic");
    });

    it("should return unknown for normal output", () => {
      const output = "function createUser() { return { id: 1, name: 'test' }; }";
      const result = smartRetryService.detectFailureMode(output, "Create a user function");
      expect(result).toBe("unknown");
    });
  });

  describe("getRetryPrompt", () => {
    it("should return a modified prompt with a strategy", () => {
      const result = smartRetryService.getRetryPrompt("Create a button", "syntax-error", 1);
      expect(result.prompt).toBeDefined();
      expect(result.strategy).toBeDefined();
      expect(result.attempt).toBe(1);
      expect(result.reasoning).toContain("syntax-error");
    });

    it("should indicate shouldContinue when under maxRetries", () => {
      const result = smartRetryService.getRetryPrompt("prompt", "unknown", 1, undefined, { maxRetries: 3 });
      expect(result.shouldContinue).toBe(true);
    });

    it("should indicate shouldContinue=false on last attempt", () => {
      const result = smartRetryService.getRetryPrompt("prompt", "unknown", 3, undefined, { maxRetries: 3 });
      expect(result.shouldContinue).toBe(false);
    });

    it("should use adaptive order by default for failure mode strategies", () => {
      const result = smartRetryService.getRetryPrompt("prompt", "syntax-error", 1);
      expect(result.strategy).toBe("constrain-output");
    });

    it("should cycle through strategies with adaptive order", () => {
      const r1 = smartRetryService.getRetryPrompt("prompt", "syntax-error", 1);
      const r2 = smartRetryService.getRetryPrompt("prompt", "syntax-error", 2);
      expect(r1.strategy).not.toBe(r2.strategy);
    });

    it("should use custom strategies when adaptiveOrder is false", () => {
      const result = smartRetryService.getRetryPrompt("prompt", "unknown", 1, undefined, {
        adaptiveOrder: false,
        strategies: ["simplify"],
      });
      expect(result.strategy).toBe("simplify");
    });
  });

  describe("applyStrategy", () => {
    it("should apply rephrase strategy", () => {
      const result = smartRetryService.applyStrategy("Do this. Then that.", "rephrase", "unknown");
      expect(result).toContain("IMPORTANT:");
    });

    it("should apply simplify strategy", () => {
      const result = smartRetryService.applyStrategy("Create a beautiful elegant comprehensive app", "simplify", "unknown");
      expect(result).toContain("Keep it simple");
      expect(result).not.toContain("beautiful");
    });

    it("should apply add-examples strategy", () => {
      const result = smartRetryService.applyStrategy("Create something", "add-examples", "unknown");
      expect(result).toContain("Example of expected output format");
      expect(result).toContain("```typescript");
    });

    it("should apply decompose strategy", () => {
      const result = smartRetryService.applyStrategy("first second third fourth fifth sixth", "decompose", "unknown");
      expect(result).toContain("step 1");
    });

    it("should apply constrain-output strategy", () => {
      const result = smartRetryService.applyStrategy("Create code", "constrain-output", "unknown");
      expect(result).toContain("ONLY valid code");
    });

    it("should apply increase-context strategy", () => {
      const result = smartRetryService.applyStrategy("Create something", "increase-context", "unknown");
      expect(result).toContain("TypeScript project");
    });
  });

  describe("session management", () => {
    it("should start a session and return an id", () => {
      const id = smartRetryService.startSession("test prompt");
      expect(id).toBeDefined();
      expect(id).toContain("retry_");
    });

    it("should record attempts in a session", () => {
      const id = smartRetryService.startSession("test prompt");
      smartRetryService.recordAttempt(id, {
        attempt: 1, strategy: "rephrase", originalPrompt: "test",
        modifiedPrompt: "modified", failureMode: "unknown",
        succeeded: false, durationMs: 100,
      });
      const session = smartRetryService.completeSession(id, false);
      expect(session).toBeDefined();
      expect(session!.attempts).toHaveLength(1);
    });

    it("should handle recording attempt for non-existent session", () => {
      smartRetryService.recordAttempt("nonexistent", {
        attempt: 1, strategy: "rephrase", originalPrompt: "test",
        modifiedPrompt: "modified", failureMode: "unknown",
        succeeded: false, durationMs: 100,
      });
    });

    it("should complete a session", () => {
      const id = smartRetryService.startSession("test prompt");
      const session = smartRetryService.completeSession(id, true, "final result");
      expect(session).toBeDefined();
      expect(session!.succeeded).toBe(true);
      expect(session!.finalResult).toBe("final result");
    });

    it("should return undefined when completing non-existent session", () => {
      const result = smartRetryService.completeSession("nonexistent", false);
      expect(result).toBeUndefined();
    });

    it("should track total duration across attempts", () => {
      const id = smartRetryService.startSession("test");
      smartRetryService.recordAttempt(id, {
        attempt: 1, strategy: "rephrase", originalPrompt: "test",
        modifiedPrompt: "m1", failureMode: "unknown", succeeded: false, durationMs: 100,
      });
      smartRetryService.recordAttempt(id, {
        attempt: 2, strategy: "simplify", originalPrompt: "test",
        modifiedPrompt: "m2", failureMode: "unknown", succeeded: true, durationMs: 200,
      });
      const session = smartRetryService.completeSession(id, true);
      expect(session!.totalDurationMs).toBe(300);
    });
  });

  describe("getStats", () => {
    it("should return zeroed stats initially", () => {
      const stats = smartRetryService.getStats();
      expect(stats.totalSessions).toBe(0);
      expect(stats.successRate).toBe(0);
      expect(stats.averageRetries).toBe(0);
    });

    it("should compute stats after sessions", () => {
      const id1 = smartRetryService.startSession("p1");
      smartRetryService.recordAttempt(id1, {
        attempt: 1, strategy: "rephrase", originalPrompt: "p1",
        modifiedPrompt: "m1", failureMode: "syntax-error", succeeded: true, durationMs: 50,
      });
      smartRetryService.completeSession(id1, true);

      const id2 = smartRetryService.startSession("p2");
      smartRetryService.recordAttempt(id2, {
        attempt: 1, strategy: "simplify", originalPrompt: "p2",
        modifiedPrompt: "m2", failureMode: "empty-output", succeeded: false, durationMs: 50,
      });
      smartRetryService.completeSession(id2, false);

      const stats = smartRetryService.getStats();
      expect(stats.totalSessions).toBe(2);
      expect(stats.successRate).toBe(0.5);
      expect(stats.averageRetries).toBe(1);
      expect(stats.strategyEffectiveness["rephrase"].uses).toBe(1);
      expect(stats.failureModeDistribution["syntax-error"]).toBe(1);
      expect(stats.failureModeDistribution["empty-output"]).toBe(1);
    });
  });

  describe("destroy", () => {
    it("should clear all state", () => {
      const id = smartRetryService.startSession("test");
      smartRetryService.completeSession(id, true);
      smartRetryService.destroy();
      const stats = smartRetryService.getStats();
      expect(stats.totalSessions).toBe(0);
    });
  });
});
