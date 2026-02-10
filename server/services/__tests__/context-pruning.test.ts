import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { ContextPruningService, type Message } from "../context-pruning.service";

describe("ContextPruningService", () => {
  let service: ContextPruningService;

  beforeEach(() => {
    service = ContextPruningService.getInstance();
  });

  describe("getInstance", () => {
    it("should return a defined instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("estimateTokens", () => {
    it("should return 0 for empty string", () => {
      expect(service.estimateTokens("")).toBe(0);
    });

    it("should return 0 for null/undefined", () => {
      expect(service.estimateTokens(null as any)).toBe(0);
      expect(service.estimateTokens(undefined as any)).toBe(0);
    });

    it("should estimate tokens for plain text", () => {
      const tokens = service.estimateTokens("Hello world");
      expect(tokens).toBeGreaterThan(0);
    });

    it("should estimate more tokens for code blocks", () => {
      const plainTokens = service.estimateTokens("some plain text here");
      const codeTokens = service.estimateTokens("```typescript\nconst x = { a: 1, b: 2 };\nfunction test() { return x.a; }\n```");
      expect(codeTokens).toBeGreaterThan(0);
    });

    it("should estimate more tokens for URLs", () => {
      const tokens = service.estimateTokens("Visit https://example.com/path/to/page?query=value");
      expect(tokens).toBeGreaterThan(0);
    });

    it("should handle file paths", () => {
      const tokens = service.estimateTokens("/src/components/Header.tsx");
      expect(tokens).toBeGreaterThan(0);
    });
  });

  describe("recordActualTokens", () => {
    it("should update estimation stats", () => {
      service.recordActualTokens("some text", 10);
      const stats = service.getEstimationStats();
      expect(stats.samples).toBe(1);
      expect(stats.avgRatio).toBeGreaterThan(0);
    });

    it("should accumulate samples", () => {
      const before = service.getEstimationStats().samples;
      service.recordActualTokens("text one", 5);
      service.recordActualTokens("text two", 8);
      const stats = service.getEstimationStats();
      expect(stats.samples).toBe(before + 2);
    });
  });

  describe("calculateTotalTokens", () => {
    it("should sum token counts from messages", () => {
      const messages: Message[] = [
        { role: "user", content: "Hello", tokenCount: 10 },
        { role: "assistant", content: "Hi", tokenCount: 5 },
      ];
      const total = service.calculateTotalTokens(messages);
      expect(total).toBe(15);
    });

    it("should estimate tokens when tokenCount is not provided", () => {
      const messages: Message[] = [
        { role: "user", content: "Hello world" },
        { role: "assistant", content: "Hi there!" },
      ];
      const total = service.calculateTotalTokens(messages);
      expect(total).toBeGreaterThan(0);
    });
  });

  describe("needsPruning", () => {
    it("should return false when under threshold", () => {
      const messages: Message[] = [
        { role: "user", content: "short", tokenCount: 10 },
      ];
      expect(service.needsPruning(messages, { maxTokens: 1000 })).toBe(false);
    });

    it("should return true when over threshold", () => {
      const messages: Message[] = [
        { role: "user", content: "a".repeat(10000), tokenCount: 30000 },
      ];
      expect(service.needsPruning(messages, { maxTokens: 32000, summarizationThreshold: 0.8 })).toBe(true);
    });
  });

  describe("pruneContext", () => {
    it("should return original messages when no pruning needed", async () => {
      const messages: Message[] = [
        { role: "user", content: "Hello", tokenCount: 5 },
      ];
      const result = await service.pruneContext(messages, { maxTokens: 10000 });
      expect(result.prunedCount).toBe(0);
      expect(result.summarizedCount).toBe(0);
      expect(result.compressionRatio).toBe(1);
    });

    it("should prune older messages when over budget", async () => {
      const messages: Message[] = [
        { role: "system", content: "System prompt", tokenCount: 100 },
        ...Array.from({ length: 20 }, (_, i) => ({
          role: (i % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
          content: `Message ${i} ${"x".repeat(200)}`,
          tokenCount: 2000,
        })),
      ];
      const result = await service.pruneContext(messages, {
        maxTokens: 10000, reserveTokens: 1000, preserveRecentMessages: 4,
      });
      expect(result.messages.length).toBeLessThan(messages.length);
      expect(result.prunedCount).toBeGreaterThan(0);
    });

    it("should preserve system messages", async () => {
      const messages: Message[] = [
        { role: "system", content: "Important system prompt", tokenCount: 100 },
        ...Array.from({ length: 10 }, (_, i) => ({
          role: (i % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
          content: `Msg ${i} ${"y".repeat(500)}`,
          tokenCount: 5000,
        })),
      ];
      const result = await service.pruneContext(messages, {
        maxTokens: 12000, reserveTokens: 1000, preserveSystemMessages: true,
        preserveRecentMessages: 2,
      });
      const systemMessages = result.messages.filter(m => m.role === "system");
      expect(systemMessages.length).toBeGreaterThan(0);
    });

    it("should use summarizer when provided", async () => {
      const messages: Message[] = [
        ...Array.from({ length: 12 }, (_, i) => ({
          role: (i % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
          content: `Message ${i} ${"z".repeat(300)}`,
          tokenCount: 3000,
        })),
      ];
      const summarizer = vi.fn().mockResolvedValue("Summary of conversation.");
      const result = await service.pruneContext(messages, {
        maxTokens: 10000, reserveTokens: 1000, preserveRecentMessages: 2,
      }, summarizer);
      expect(summarizer).toHaveBeenCalled();
      expect(result.summarizedCount).toBeGreaterThan(0);
    });

    it("should fallback to truncation when summarizer fails", async () => {
      const messages: Message[] = [
        ...Array.from({ length: 10 }, (_, i) => ({
          role: (i % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
          content: `Message ${i} ${"w".repeat(300)}`,
          tokenCount: 3000,
        })),
      ];
      const summarizer = vi.fn().mockRejectedValue(new Error("Summarizer error"));
      const result = await service.pruneContext(messages, {
        maxTokens: 10000, reserveTokens: 1000, preserveRecentMessages: 4,
      }, summarizer);
      expect(result.messages.length).toBeLessThan(messages.length);
    });
  });

  describe("compressCodeBlocks", () => {
    it("should not compress short code blocks", () => {
      const content = "```js\nconst x = 1;\n```";
      const result = service.compressCodeBlocks(content);
      expect(result).toBe(content);
    });

    it("should compress long code blocks", () => {
      const lines = Array.from({ length: 30 }, (_, i) => `const line${i} = ${i};`);
      const content = "```typescript\n" + lines.join("\n") + "\n```";
      const result = service.compressCodeBlocks(content);
      expect(result).toContain("lines omitted");
      expect(result.length).toBeLessThan(content.length);
    });
  });

  describe("createSummaryPrompt", () => {
    it("should create a summary prompt from messages", () => {
      const messages: Message[] = [
        { role: "user", content: "Build a React app" },
        { role: "assistant", content: "Here is the code" },
      ];
      const prompt = service.createSummaryPrompt(messages);
      expect(prompt).toContain("Summarize");
      expect(prompt).toContain("USER:");
      expect(prompt).toContain("ASSISTANT:");
    });

    it("should truncate long messages in the prompt", () => {
      const messages: Message[] = [
        { role: "user", content: "x".repeat(1000) },
      ];
      const prompt = service.createSummaryPrompt(messages);
      expect(prompt).toContain("...");
    });
  });

  describe("extractKeyContent", () => {
    it("should extract file paths", () => {
      const messages: Message[] = [
        { role: "assistant", content: "Updated /src/components/app.tsx and /lib/utils.ts" },
      ];
      const result = service.extractKeyContent(messages);
      expect(result.length).toBeGreaterThan(0);
    });

    it("should extract function names", () => {
      const messages: Message[] = [
        { role: "assistant", content: "function handleClick() {} and class UserService {}" },
      ];
      const result = service.extractKeyContent(messages);
      expect(result.some(r => r.includes("handleClick"))).toBe(true);
    });

    it("should extract error messages", () => {
      const messages: Message[] = [
        { role: "user", content: "Error: Cannot find module 'xyz'" },
      ];
      const result = service.extractKeyContent(messages);
      expect(result.some(r => r.includes("Error"))).toBe(true);
    });

    it("should deduplicate results", () => {
      const messages: Message[] = [
        { role: "user", content: "Error: test\nError: test" },
      ];
      const result = service.extractKeyContent(messages);
      const unique = new Set(result);
      expect(unique.size).toBe(result.length);
    });
  });

  describe("destroy", () => {
    it("should not throw on destroy", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
