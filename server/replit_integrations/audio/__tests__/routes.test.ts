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

vi.mock("../../chat/storage", () => {
  const storage = {
    getAllConversations: vi.fn(),
    getConversation: vi.fn(),
    createConversation: vi.fn(),
    deleteConversation: vi.fn(),
    getMessagesByConversation: vi.fn(),
    createMessage: vi.fn(),
  };
  return { chatStorage: storage, __mockStorage: storage };
});

vi.mock("../client", () => ({
  openai: {
    chat: { completions: { create: vi.fn() } },
  },
  speechToText: vi.fn(),
  ensureCompatibleFormat: vi.fn(),
}));

import express from "express";
import request from "supertest";
import { registerAudioRoutes } from "../routes";
import { chatStorage } from "../../chat/storage";

const mockStorage = chatStorage as any;

let app: express.Express;

beforeEach(() => {
  vi.clearAllMocks();
  app = express();
  app.use(express.json());
  registerAudioRoutes(app);
});

describe("GET /api/conversations", () => {
  it("returns list of conversations", async () => {
    mockStorage.getAllConversations.mockResolvedValue([
      { id: 1, title: "Test", createdAt: new Date() },
    ]);
    const res = await request(app).get("/api/conversations");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it("returns 500 on error", async () => {
    mockStorage.getAllConversations.mockRejectedValue(new Error("db fail"));
    const res = await request(app).get("/api/conversations");
    expect(res.status).toBe(500);
    expect(res.body.error).toBe("Failed to fetch conversations");
  });
});

describe("GET /api/conversations/:id", () => {
  it("returns conversation with messages", async () => {
    mockStorage.getConversation.mockResolvedValue({ id: 1, title: "Test" });
    mockStorage.getMessagesByConversation.mockResolvedValue([]);
    const res = await request(app).get("/api/conversations/1");
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(1);
    expect(res.body.messages).toEqual([]);
  });

  it("returns 404 when not found", async () => {
    mockStorage.getConversation.mockResolvedValue(undefined);
    const res = await request(app).get("/api/conversations/999");
    expect(res.status).toBe(404);
  });
});

describe("POST /api/conversations", () => {
  it("creates a conversation", async () => {
    mockStorage.createConversation.mockResolvedValue({ id: 1, title: "My Chat" });
    const res = await request(app).post("/api/conversations").send({ title: "My Chat" });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe("My Chat");
  });

  it("defaults title to New Chat", async () => {
    mockStorage.createConversation.mockResolvedValue({ id: 1, title: "New Chat" });
    await request(app).post("/api/conversations").send({});
    expect(mockStorage.createConversation).toHaveBeenCalledWith("New Chat");
  });
});

describe("DELETE /api/conversations/:id", () => {
  it("deletes a conversation", async () => {
    mockStorage.deleteConversation.mockResolvedValue(undefined);
    const res = await request(app).delete("/api/conversations/1");
    expect(res.status).toBe(204);
  });

  it("returns 500 on error", async () => {
    mockStorage.deleteConversation.mockRejectedValue(new Error("fail"));
    const res = await request(app).delete("/api/conversations/1");
    expect(res.status).toBe(500);
  });
});

describe("POST /api/conversations/:id/messages", () => {
  it("returns 400 when audio is missing", async () => {
    const res = await request(app)
      .post("/api/conversations/1/messages")
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Audio data (base64) is required");
  });
});
