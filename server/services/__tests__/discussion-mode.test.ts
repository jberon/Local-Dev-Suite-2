import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { discussionModeService } from "../discussion-mode.service";

describe("DiscussionModeService", () => {
  beforeEach(() => {
    discussionModeService.destroy();
  });

  describe("getOrCreateSession", () => {
    it("creates a new session for a project", () => {
      const session = discussionModeService.getOrCreateSession("p1");
      expect(session.projectId).toBe("p1");
      expect(session.id).toMatch(/^disc_/);
      expect(session.messages).toEqual([]);
    });

    it("returns existing session for same project", () => {
      const first = discussionModeService.getOrCreateSession("p1");
      const second = discussionModeService.getOrCreateSession("p1");
      expect(first.id).toBe(second.id);
    });

    it("creates separate sessions for different projects", () => {
      const s1 = discussionModeService.getOrCreateSession("p1");
      const s2 = discussionModeService.getOrCreateSession("p2");
      expect(s1.id).not.toBe(s2.id);
    });
  });

  describe("getSession", () => {
    it("returns undefined for unknown session id", () => {
      expect(discussionModeService.getSession("unknown")).toBeUndefined();
    });

    it("returns session by id", () => {
      const created = discussionModeService.getOrCreateSession("p1");
      const found = discussionModeService.getSession(created.id);
      expect(found).toBe(created);
    });
  });

  describe("getSessionByProject", () => {
    it("returns undefined for unknown project", () => {
      expect(discussionModeService.getSessionByProject("unknown")).toBeUndefined();
    });

    it("returns session by project id", () => {
      const created = discussionModeService.getOrCreateSession("p1");
      const found = discussionModeService.getSessionByProject("p1");
      expect(found!.id).toBe(created.id);
    });
  });

  describe("addMessage", () => {
    it("adds a user message", () => {
      const session = discussionModeService.getOrCreateSession("p1");
      const msg = discussionModeService.addMessage(session.id, "user", "Hello");
      expect(msg.role).toBe("user");
      expect(msg.content).toBe("Hello");
      expect(msg.id).toMatch(/^msg_/);
      expect(session.messages).toHaveLength(1);
    });

    it("adds an assistant message with suggestions", () => {
      const session = discussionModeService.getOrCreateSession("p1");
      const msg = discussionModeService.addMessage(session.id, "assistant", "Here is my idea", {
        suggestions: ["Option A", "Option B"],
        canApply: true,
      });
      expect(msg.suggestions).toEqual(["Option A", "Option B"]);
      expect(msg.canApply).toBe(true);
    });

    it("throws for unknown session", () => {
      expect(() =>
        discussionModeService.addMessage("bad-id", "user", "test")
      ).toThrow("Discussion session bad-id not found");
    });

    it("trims messages beyond max", () => {
      const session = discussionModeService.getOrCreateSession("p1");
      for (let i = 0; i < 110; i++) {
        discussionModeService.addMessage(session.id, "user", `msg ${i}`);
      }
      expect(session.messages.length).toBeLessThanOrEqual(100);
    });

    it("updates lastActiveAt", () => {
      const session = discussionModeService.getOrCreateSession("p1");
      const before = session.lastActiveAt;
      discussionModeService.addMessage(session.id, "user", "ping");
      expect(session.lastActiveAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    });
  });

  describe("classifyIntent", () => {
    it("classifies build intent", () => {
      const result = discussionModeService.classifyIntent("Let's build this now");
      expect(result.intent).toBe("build");
      expect(result.confidence).toBeGreaterThan(0);
    });

    it("classifies discuss intent", () => {
      const result = discussionModeService.classifyIntent("What if we used a different approach?");
      expect(result.intent).toBe("discuss");
    });

    it("classifies short confirmations as build", () => {
      const result = discussionModeService.classifyIntent("do it");
      expect(result.intent).toBe("build");
    });

    it("defaults to discuss for ambiguous messages", () => {
      const result = discussionModeService.classifyIntent("I have some thoughts about the project");
      expect(result.intent).toBe("discuss");
    });

    it("adds question mark bonus for discuss", () => {
      const withQ = discussionModeService.classifyIntent("something?");
      expect(withQ.intent).toBe("discuss");
    });

    it("classifies go ahead as build", () => {
      const result = discussionModeService.classifyIntent("go ahead and build this now");
      expect(result.intent).toBe("build");
    });

    it("classifies pros and cons as discuss", () => {
      const result = discussionModeService.classifyIntent("What are the pros and cons?");
      expect(result.intent).toBe("discuss");
    });
  });

  describe("analyzeConversation", () => {
    it("returns empty analysis for no messages", () => {
      const session = discussionModeService.getOrCreateSession("p1");
      const analysis = discussionModeService.analyzeConversation(session.id);
      expect(analysis.hasActionableIdeas).toBe(false);
      expect(analysis.technologies).toEqual([]);
      expect(analysis.features).toEqual([]);
    });

    it("returns empty analysis for unknown session", () => {
      const analysis = discussionModeService.analyzeConversation("unknown");
      expect(analysis.hasActionableIdeas).toBe(false);
    });

    it("detects technologies", () => {
      const session = discussionModeService.getOrCreateSession("p1");
      discussionModeService.addMessage(session.id, "user", "Let's use React and TypeScript with Tailwind");
      const analysis = discussionModeService.analyzeConversation(session.id);
      expect(analysis.technologies).toContain("react");
      expect(analysis.technologies).toContain("typescript");
      expect(analysis.technologies).toContain("tailwind");
    });

    it("detects features", () => {
      const session = discussionModeService.getOrCreateSession("p1");
      discussionModeService.addMessage(session.id, "user", "We need authentication and a dashboard");
      const analysis = discussionModeService.analyzeConversation(session.id);
      expect(analysis.features).toContain("authentication");
      expect(analysis.features).toContain("dashboard");
    });

    it("marks actionable when enough features detected", () => {
      const session = discussionModeService.getOrCreateSession("p1");
      discussionModeService.addMessage(session.id, "user", "We need authentication, chat, and search");
      const analysis = discussionModeService.analyzeConversation(session.id);
      expect(analysis.hasActionableIdeas).toBe(true);
      expect(analysis.suggestedPrompt).toBeTruthy();
    });

    it("detects key decisions", () => {
      const session = discussionModeService.getOrCreateSession("p1");
      discussionModeService.addMessage(session.id, "assistant", "We decided to use PostgreSQL for data.");
      const analysis = discussionModeService.analyzeConversation(session.id);
      expect(analysis.keyDecisions.length).toBeGreaterThan(0);
    });
  });

  describe("getSystemPrompt", () => {
    it("returns a non-empty string", () => {
      const prompt = discussionModeService.getSystemPrompt();
      expect(prompt).toBeTruthy();
      expect(prompt).toContain("DISCUSSION MODE");
    });
  });

  describe("buildContextMessages", () => {
    it("returns empty for unknown session", () => {
      expect(discussionModeService.buildContextMessages("unknown")).toEqual([]);
    });

    it("maps messages to role/content pairs", () => {
      const session = discussionModeService.getOrCreateSession("p1");
      discussionModeService.addMessage(session.id, "user", "hello");
      discussionModeService.addMessage(session.id, "assistant", "hi there");
      const msgs = discussionModeService.buildContextMessages(session.id);
      expect(msgs).toHaveLength(2);
      expect(msgs[0]).toEqual({ role: "user", content: "hello" });
      expect(msgs[1]).toEqual({ role: "assistant", content: "hi there" });
    });
  });

  describe("clearSession", () => {
    it("removes a session by id", () => {
      const session = discussionModeService.getOrCreateSession("p1");
      const result = discussionModeService.clearSession(session.id);
      expect(result).toBe(true);
      expect(discussionModeService.getSession(session.id)).toBeUndefined();
    });

    it("returns false for unknown session", () => {
      expect(discussionModeService.clearSession("unknown")).toBe(false);
    });
  });

  describe("clearProjectSession", () => {
    it("removes session by project id", () => {
      const session = discussionModeService.getOrCreateSession("p1");
      const result = discussionModeService.clearProjectSession("p1");
      expect(result).toBe(true);
      expect(discussionModeService.getSessionByProject("p1")).toBeUndefined();
    });

    it("returns false for unknown project", () => {
      expect(discussionModeService.clearProjectSession("unknown")).toBe(false);
    });
  });

  describe("getStats", () => {
    it("returns zero when no sessions", () => {
      const stats = discussionModeService.getStats();
      expect(stats.activeSessions).toBe(0);
      expect(stats.totalMessages).toBe(0);
    });

    it("counts sessions and messages", () => {
      const s1 = discussionModeService.getOrCreateSession("p1");
      discussionModeService.addMessage(s1.id, "user", "msg1");
      discussionModeService.addMessage(s1.id, "user", "msg2");
      const s2 = discussionModeService.getOrCreateSession("p2");
      discussionModeService.addMessage(s2.id, "user", "msg3");

      const stats = discussionModeService.getStats();
      expect(stats.activeSessions).toBe(2);
      expect(stats.totalMessages).toBe(3);
    });
  });

  describe("destroy", () => {
    it("clears sessions and cleanup interval", () => {
      discussionModeService.getOrCreateSession("p1");
      discussionModeService.destroy();
      const stats = discussionModeService.getStats();
      expect(stats.activeSessions).toBe(0);
    });
  });
});
