import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));

vi.mock("../../../lib/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock("../client", () => {
  const mockGenerate = vi.fn();
  return {
    openai: {
      images: { generate: mockGenerate },
    },
    __mockGenerate: mockGenerate,
  };
});

import express from "express";
import request from "supertest";
import { registerImageRoutes } from "../routes";

let mockGenerate: ReturnType<typeof vi.fn>;

let app: express.Express;

beforeEach(async () => {
  vi.clearAllMocks();
  const clientMod = await import("../client");
  mockGenerate = (clientMod as any).__mockGenerate;
  app = express();
  app.use(express.json());
  registerImageRoutes(app);
});

describe("POST /api/generate-image", () => {
  it("returns 400 when prompt is missing", async () => {
    const res = await request(app).post("/api/generate-image").send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Prompt is required");
  });

  it("generates image and returns url/b64_json", async () => {
    mockGenerate.mockResolvedValue({
      data: [{ url: "https://example.com/img.png", b64_json: "abc123" }],
    });

    const res = await request(app)
      .post("/api/generate-image")
      .send({ prompt: "A cat" });
    expect(res.status).toBe(200);
    expect(res.body.url).toBe("https://example.com/img.png");
    expect(res.body.b64_json).toBe("abc123");
  });

  it("uses default size 1024x1024", async () => {
    mockGenerate.mockResolvedValue({ data: [{}] });
    await request(app).post("/api/generate-image").send({ prompt: "test" });
    expect(mockGenerate).toHaveBeenCalledWith(expect.objectContaining({
      size: "1024x1024",
    }));
  });

  it("accepts custom size", async () => {
    mockGenerate.mockResolvedValue({ data: [{}] });
    await request(app).post("/api/generate-image").send({ prompt: "test", size: "512x512" });
    expect(mockGenerate).toHaveBeenCalledWith(expect.objectContaining({
      size: "512x512",
    }));
  });

  it("returns 500 on OpenAI error", async () => {
    mockGenerate.mockRejectedValue(new Error("OpenAI error"));
    const res = await request(app).post("/api/generate-image").send({ prompt: "test" });
    expect(res.status).toBe(500);
    expect(res.body.error).toBe("Failed to generate image");
  });
});
