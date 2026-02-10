import { describe, it, expect } from "vitest";

import {
  conversations,
  messages,
  insertConversationSchema,
  insertMessageSchema,
  type Conversation,
  type InsertConversation,
  type Message,
  type InsertMessage,
} from "../models/chat";

describe("conversations table", () => {
  it("is defined", () => {
    expect(conversations).toBeDefined();
  });
});

describe("messages table", () => {
  it("is defined", () => {
    expect(messages).toBeDefined();
  });
});

describe("insertConversationSchema", () => {
  it("validates a correct conversation insert", () => {
    const valid = { title: "My Chat" };
    const result = insertConversationSchema.parse(valid);
    expect(result.title).toBe("My Chat");
  });

  it("rejects missing title", () => {
    expect(() => insertConversationSchema.parse({})).toThrow();
  });

  it("omits id and createdAt", () => {
    const result = insertConversationSchema.parse({ title: "Test" });
    expect(result).not.toHaveProperty("id");
    expect(result).not.toHaveProperty("createdAt");
  });
});

describe("insertMessageSchema", () => {
  it("validates a correct message insert", () => {
    const valid = { conversationId: 1, role: "user", content: "hello" };
    const result = insertMessageSchema.parse(valid);
    expect(result.conversationId).toBe(1);
    expect(result.role).toBe("user");
    expect(result.content).toBe("hello");
  });

  it("rejects missing content", () => {
    expect(() => insertMessageSchema.parse({ conversationId: 1, role: "user" })).toThrow();
  });

  it("rejects missing role", () => {
    expect(() => insertMessageSchema.parse({ conversationId: 1, content: "hi" })).toThrow();
  });

  it("omits id and createdAt", () => {
    const result = insertMessageSchema.parse({
      conversationId: 1, role: "assistant", content: "hi",
    });
    expect(result).not.toHaveProperty("id");
    expect(result).not.toHaveProperty("createdAt");
  });
});

describe("type exports", () => {
  it("Conversation type can be used", () => {
    const conv: Conversation = {
      id: 1,
      title: "Test",
      createdAt: new Date(),
    };
    expect(conv.id).toBe(1);
  });

  it("Message type can be used", () => {
    const msg: Message = {
      id: 1,
      conversationId: 1,
      role: "user",
      content: "hi",
      createdAt: new Date(),
    };
    expect(msg.role).toBe("user");
  });

  it("InsertConversation type can be used", () => {
    const insert: InsertConversation = { title: "New" };
    expect(insert.title).toBe("New");
  });

  it("InsertMessage type can be used", () => {
    const insert: InsertMessage = { conversationId: 1, role: "user", content: "msg" };
    expect(insert.content).toBe("msg");
  });
});
