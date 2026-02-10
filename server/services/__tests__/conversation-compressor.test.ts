import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { conversationCompressorService, type Message } from "../conversation-compressor.service";

describe("ConversationCompressorService", () => {
  const service = conversationCompressorService;

  beforeEach(() => {
    service.configure({
      enabled: true,
      maxMessages: 50,
      maxTokens: 8192,
      preserveRecentCount: 5,
    });
  });

  describe("getInstance", () => {
    it("should return a defined instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("configure", () => {
    it("should update configuration", () => {
      service.configure({ maxMessages: 100 });
      expect(service.isEnabled()).toBe(true);
    });

    it("should allow disabling", () => {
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

  describe("shouldCompress", () => {
    it("should return false when disabled", () => {
      service.configure({ enabled: false });
      const messages: Message[] = Array.from({ length: 100 }, (_, i) => ({
        role: "user" as const,
        content: `message ${i}`,
      }));
      expect(service.shouldCompress(messages)).toBe(false);
      service.configure({ enabled: true });
    });

    it("should return true when messages exceed maxMessages", () => {
      service.configure({ maxMessages: 5 });
      const messages: Message[] = Array.from({ length: 10 }, (_, i) => ({
        role: "user" as const,
        content: `message ${i}`,
      }));
      expect(service.shouldCompress(messages)).toBe(true);
    });

    it("should return true when tokens exceed maxTokens", () => {
      service.configure({ maxTokens: 10 });
      const messages: Message[] = [
        { role: "user", content: "x".repeat(1000) },
      ];
      expect(service.shouldCompress(messages)).toBe(true);
    });

    it("should return false for small conversations", () => {
      const messages: Message[] = [
        { role: "user", content: "hello" },
        { role: "assistant", content: "hi" },
      ];
      expect(service.shouldCompress(messages)).toBe(false);
    });
  });

  describe("compressConversation", () => {
    it("should return uncompressed result when below threshold", () => {
      const messages: Message[] = [
        { role: "user", content: "hello" },
        { role: "assistant", content: "hi there" },
      ];
      const result = service.compressConversation(messages);
      expect(result.messages).toEqual(messages);
      expect(result.compressionResult.compressionRatio).toBe(1.0);
      expect(result.summary).toBe("");
    });

    it("should compress when messages exceed limit", () => {
      service.configure({ maxMessages: 5, preserveRecentCount: 2 });
      const messages: Message[] = Array.from({ length: 20 }, (_, i) => ({
        role: i % 2 === 0 ? ("user" as const) : ("assistant" as const),
        content: `Message number ${i} with some content about building features and code`,
      }));
      const result = service.compressConversation(messages);
      expect(result.messages.length).toBeLessThan(messages.length);
      expect(result.compressionResult.originalMessages).toBe(20);
      expect(result.compressionResult.compressedMessages).toBeLessThan(20);
    });

    it("should preserve recent messages", () => {
      service.configure({ maxMessages: 3, preserveRecentCount: 2 });
      const messages: Message[] = Array.from({ length: 10 }, (_, i) => ({
        role: i % 2 === 0 ? ("user" as const) : ("assistant" as const),
        content: `Message ${i}`,
      }));
      const result = service.compressConversation(messages);
      const lastTwo = messages.slice(-2);
      expect(result.messages.slice(-2).map((m) => m.content)).toEqual(
        lastTwo.map((m) => m.content)
      );
    });

    it("should include a system summary message", () => {
      service.configure({ maxMessages: 3, preserveRecentCount: 2 });
      const messages: Message[] = Array.from({ length: 10 }, (_, i) => ({
        role: i % 2 === 0 ? ("user" as const) : ("assistant" as const),
        content: `Let's build a feature ${i} with React and TypeScript`,
      }));
      const result = service.compressConversation(messages);
      const systemMsg = result.messages.find((m) => m.role === "system");
      expect(systemMsg).toBeDefined();
      expect(systemMsg!.content).toContain("Previous Conversation Summary");
    });

    it("should extract key points", () => {
      service.configure({ maxMessages: 3, preserveRecentCount: 2 });
      const messages: Message[] = [
        { role: "user", content: "I prefer using TypeScript for everything" },
        { role: "assistant", content: "I'll use TypeScript. Let's build the API first." },
        { role: "user", content: "Going to use React for the frontend" },
        { role: "assistant", content: "Great choice. I'll set up the project now." },
        { role: "user", content: "Add a login page" },
        { role: "assistant", content: "I'll create the login component." },
      ];
      const result = service.compressConversation(messages);
      expect(result.compressionResult).toBeDefined();
    });

    it("should extract critical security info", () => {
      service.configure({ maxMessages: 3, preserveRecentCount: 1 });
      const messages: Message[] = [
        { role: "user", content: "Make sure to handle the API key securely" },
        { role: "assistant", content: "I'll use environment variables for the secret token" },
        { role: "user", content: "Also consider database schema changes" },
        { role: "assistant", content: "I'll update the migration files" },
        { role: "user", content: "Proceed" },
      ];
      const result = service.compressConversation(messages);
      const hasSecurityInfo = result.compressionResult.preservedCriticalInfo.some(
        (info) => info.includes("Security") || info.includes("Database")
      );
      expect(hasSecurityInfo).toBe(true);
    });

    it("should track compression ratio", () => {
      service.configure({ maxMessages: 3, preserveRecentCount: 2 });
      const messages: Message[] = Array.from({ length: 20 }, (_, i) => ({
        role: i % 2 === 0 ? ("user" as const) : ("assistant" as const),
        content: `Detailed message ${i} about implementing complex feature with various technical details`,
      }));
      const result = service.compressConversation(messages);
      expect(result.compressionResult.compressionRatio).toBeGreaterThan(0);
      expect(result.compressionResult.compressionRatio).toBeLessThanOrEqual(1);
    });
  });

  describe("compressIncrementally", () => {
    it("should combine existing compression with new messages", () => {
      const initialMessages: Message[] = [
        { role: "user", content: "Start the project" },
        { role: "assistant", content: "Project started" },
      ];
      const initial = service.compressConversation(initialMessages);

      const newMessages: Message[] = [
        { role: "user", content: "Add a feature" },
        { role: "assistant", content: "Feature added" },
      ];
      const result = service.compressIncrementally(initial, newMessages);
      expect(result.messages.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe("destroy", () => {
    it("should not throw", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
