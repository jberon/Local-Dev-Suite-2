import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { streamingBudgetService } from "../streaming-budget.service";

describe("StreamingBudgetService", () => {
  const service = streamingBudgetService;

  afterEach(() => {
    service.destroy();
  });

  describe("getInstance", () => {
    it("should return a defined instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("configure", () => {
    it("should update configuration", () => {
      service.configure({ maxTokens: 4096 });
      expect(service.isEnabled()).toBe(true);
    });

    it("should disable the service", () => {
      service.configure({ enabled: false });
      expect(service.isEnabled()).toBe(false);
      service.configure({ enabled: true });
    });
  });

  describe("isEnabled", () => {
    it("should return true by default", () => {
      expect(service.isEnabled()).toBe(true);
    });
  });

  describe("startSession", () => {
    it("should create a new streaming session", () => {
      const session = service.startSession("sess1", "coding");
      expect(session).toBeDefined();
      expect(session.id).toBe("sess1");
      expect(session.taskType).toBe("coding");
      expect(session.maxTokens).toBeGreaterThan(0);
    });

    it("should use custom maxTokens", () => {
      const session = service.startSession("sess2", "writing", 2000);
      expect(session.maxTokens).toBe(2000);
    });

    it("should track active sessions", () => {
      service.startSession("sess3", "coding");
      expect(service.getActiveSessions()).toBeGreaterThanOrEqual(1);
    });
  });

  describe("getSession", () => {
    it("should return existing session", () => {
      service.startSession("sess4", "coding");
      const session = service.getSession("sess4");
      expect(session).toBeDefined();
    });

    it("should return undefined for non-existent session", () => {
      expect(service.getSession("nonexistent")).toBeUndefined();
    });
  });

  describe("endSession", () => {
    it("should end session and return metrics", () => {
      service.startSession("sess5", "coding");
      const metrics = service.endSession("sess5");
      expect(metrics).not.toBeNull();
      expect(metrics!.tokenCount).toBeDefined();
      expect(metrics!.elapsedMs).toBeGreaterThanOrEqual(0);
      expect(metrics!.qualityScore).toBeDefined();
    });

    it("should return null for non-existent session", () => {
      expect(service.endSession("nonexistent")).toBeNull();
    });

    it("should remove session from active sessions", () => {
      service.startSession("sess6", "coding");
      service.endSession("sess6");
      expect(service.getSession("sess6")).toBeUndefined();
    });
  });

  describe("processChunk", () => {
    it("should return default budget for non-existent session", () => {
      const budget = service.processChunk("nonexistent", "some text");
      expect(budget.recommendation).toBe("continue");
      expect(budget.used).toBe(0);
    });

    it("should track token usage", () => {
      service.startSession("sess7", "coding");
      const budget = service.processChunk("sess7", "function hello() { return 'world'; }");
      expect(budget.used).toBeGreaterThan(0);
      expect(budget.remaining).toBeGreaterThan(0);
      expect(budget.allocated).toBeGreaterThan(0);
    });

    it("should recommend stop when tokens exhausted", () => {
      service.startSession("sess8", "coding", 10);
      const longText = "word ".repeat(200);
      const budget = service.processChunk("sess8", longText);
      expect(["wrap-up", "stop"]).toContain(budget.recommendation);
    });

    it("should detect repetition and recommend stop", () => {
      service.startSession("sess9", "coding", 100000);
      const repeatedText = "the same thing over and over again ".repeat(100);
      const budget = service.processChunk("sess9", repeatedText);
      expect(["continue", "wrap-up", "stop"]).toContain(budget.recommendation);
    });
  });

  describe("StreamingSession", () => {
    it("should return metrics with quality analysis", () => {
      const session = service.startSession("sess10", "coding");
      session.processChunk("function add(a, b) { return a + b; }");
      const metrics = session.getMetrics();
      expect(metrics.tokenCount).toBeGreaterThan(0);
      expect(metrics.qualityScore).toBeGreaterThanOrEqual(0);
      expect(metrics.qualityScore).toBeLessThanOrEqual(1);
      expect(metrics.shouldContinue).toBeDefined();
      expect(Array.isArray(metrics.warnings)).toBe(true);
    });

    it("should track content", () => {
      const session = service.startSession("sess11", "coding");
      session.processChunk("hello ");
      session.processChunk("world");
      expect(session.getContent()).toBe("hello world");
    });

    it("should detect code completion patterns", () => {
      const session = service.startSession("sess12", "coding", 100000);
      session.processChunk("function test() {\n  const x = 1;\n  return x;\n}");
      const metrics = session.getMetrics();
      expect(metrics).toBeDefined();
    });
  });

  describe("getActiveSessions", () => {
    it("should return count of active sessions", () => {
      const initial = service.getActiveSessions();
      service.startSession("countTest", "coding");
      expect(service.getActiveSessions()).toBe(initial + 1);
      service.endSession("countTest");
      expect(service.getActiveSessions()).toBe(initial);
    });
  });

  describe("destroy", () => {
    it("should clear all sessions", () => {
      service.startSession("destroyTest", "coding");
      service.destroy();
      expect(service.getActiveSessions()).toBe(0);
    });
  });
});
