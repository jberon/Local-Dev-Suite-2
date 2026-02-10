import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));

vi.mock("../../../lib/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock("../../../lib/sse", () => ({
  createSSEConnection: vi.fn(() => ({
    sendData: vi.fn(),
    close: vi.fn(),
    onClose: vi.fn(),
    isConnected: vi.fn(() => true),
  })),
}));

vi.mock("../storage", () => {
  const storage = {
    getAllConversations: vi.fn(),
    getConversation: vi.fn(),
    createConversation: vi.fn(),
    deleteConversation: vi.fn(),
    getMessagesByConversation: vi.fn(),
    createMessage: vi.fn(),
  };
  return { chatStorage: storage };
});

vi.mock("openai", () => {
  function MockOpenAI() {
    return {
      chat: { completions: { create: vi.fn() } },
    };
  }
  return { default: MockOpenAI };
});

import express from "express";
import request from "supertest";
import { registerChatRoutes } from "../routes";
import { chatStorage } from "../storage";

const mockStorage = chatStorage as any;

let app: express.Express;

beforeEach(() => {
  vi.clearAllMocks();
  app = express();
  app.use(express.json());
  registerChatRoutes(app);
});

describe("GET /api/conversations", () => {
  it("returns list of conversations", async () => {
    mockStorage.getAllConversations.mockResolvedValue([{ id: 1, title: "Chat" }]);
    const res = await request(app).get("/api/conversations");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it("returns 500 on error", async () => {
    mockStorage.getAllConversations.mockRejectedValue(new Error("fail"));
    const res = await request(app).get("/api/conversations");
    expect(res.status).toBe(500);
  });
});

describe("GET /api/conversations/:id", () => {
  it("returns conversation with messages", async () => {
    mockStorage.getConversation.mockResolvedValue({ id: 1, title: "Test" });
    mockStorage.getMessagesByConversation.mockResolvedValue([
      { id: 1, role: "user", content: "hi" },
    ]);
    const res = await request(app).get("/api/conversations/1");
    expect(res.status).toBe(200);
    expect(res.body.messages).toHaveLength(1);
  });

  it("returns 404 when not found", async () => {
    mockStorage.getConversation.mockResolvedValue(undefined);
    const res = await request(app).get("/api/conversations/999");
    expect(res.status).toBe(404);
  });

  it("returns 500 on error", async () => {
    mockStorage.getConversation.mockRejectedValue(new Error("fail"));
    const res = await request(app).get("/api/conversations/1");
    expect(res.status).toBe(500);
  });
});

describe("POST /api/conversations", () => {
  it("creates a conversation with provided title", async () => {
    mockStorage.createConversation.mockResolvedValue({ id: 1, title: "My Chat" });
    const res = await request(app).post("/api/conversations").send({ title: "My Chat" });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe("My Chat");
  });

  it("uses default title when none provided", async () => {
    mockStorage.createConversation.mockResolvedValue({ id: 1, title: "New Chat" });
    await request(app).post("/api/conversations").send({});
    expect(mockStorage.createConversation).toHaveBeenCalledWith("New Chat");
  });
});

describe("DELETE /api/conversations/:id", () => {
  it("deletes a conversation and returns 204", async () => {
    mockStorage.deleteConversation.mockResolvedValue(undefined);
    const res = await request(app).delete("/api/conversations/1");
    expect(res.status).toBe(204);
  });
});
