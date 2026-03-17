import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));
vi.mock("../../lib/constants", async () => {
  const actual = await vi.importActual("../../lib/constants");
  return {
    ...actual,
    LLM: { DEFAULT_ENDPOINT: "http://localhost:1234/v1" },
    TIMING: { CLEANUP_INTERVAL_MS: 60000, RATE_LIMIT_WINDOW_MS: 60000 },
  };
});
vi.mock("../../middleware/rate-limiter", () => ({
  chatRateLimit: (_req: any, _res: any, next: any) => next(),
  generateRateLimit: (_req: any, _res: any, next: any) => next(),
}));
vi.mock("../../middleware/rate-limit", () => ({
  generationRateLimiter: (_req: any, _res: any, next: any) => next(),
  createRateLimiter: () => (_req: any, _res: any, next: any) => next(),
}));
vi.mock("../../lib/async-handler", () => ({
  asyncHandler: (fn: any) => fn,
}));

const sseDataCalls: any[] = [];
const sseCloseCalls: number[] = [];

vi.mock("../../lib/sse", () => ({
  createSSEConnection: vi.fn((_req: any, res: any) => ({
    sendData: vi.fn((data: any) => { sseDataCalls.push(data); }),
    send: vi.fn(),
    close: vi.fn(() => { sseCloseCalls.push(1); if (!res.writableEnded) res.end(); }),
    isConnected: vi.fn(() => true),
    onClose: vi.fn(),
  })),
  sseConnectionManager: { getStats: vi.fn() },
}));

const mockChatGenerationService = {
  handleChat: vi.fn(),
  handleRefine: vi.fn(),
};

vi.mock("../../services/chat-generation.service", () => ({
  chatGenerationService: mockChatGenerationService,
}));

vi.mock("../../storage", () => ({
  storage: {
    getProject: vi.fn(),
    updateProject: vi.fn(),
    addMessage: vi.fn(),
  },
}));

vi.mock("../../llm-client", () => ({
  createLLMClient: vi.fn(),
  LLM_DEFAULTS: { temperature: { planner: 0.3, builder: 0.5 }, maxTokens: { plan: 4000, fullStack: 8000, quickApp: 4000 } },
  getActiveLLMClient: vi.fn(() => ({
    client: { chat: { completions: { create: vi.fn() } } },
    isCloud: false,
  })),
}));

vi.mock("../../code-generator", () => ({
  generateFullStackProject: vi.fn(),
}));

vi.mock("../../generators/validator", () => ({
  validateGeneratedCode: vi.fn(),
}));

vi.mock("../llm", () => ({
  SYSTEM_PROMPT: "system",
  REFINEMENT_SYSTEM: "refine",
}));

vi.mock("../../services/web-search.service", () => ({
  searchWeb: vi.fn(),
  formatSearchResultsForContext: vi.fn(),
}));

vi.mock("../../services/web-search-classifier.service", () => ({
  shouldUseWebSearch: vi.fn(),
  decideWebSearchAction: vi.fn(),
}));

vi.mock("../../services/orchestrator.service", () => ({
  createOrchestrator: vi.fn(),
}));

vi.mock("../../services/production-orchestrator.service", () => ({
  createProductionOrchestrator: vi.fn(),
}));

vi.mock("../../lib/validation", () => ({
  validateBody: vi.fn(),
}));

vi.mock("../../services/code-quality-pipeline.service", () => ({
  codeQualityPipelineService: { analyzeAndFix: vi.fn() },
}));

vi.mock("../../db", () => ({ db: null }));

import express from "express";
import request from "supertest";

const validSettings = {
  endpoint: "http://localhost:1234/v1",
  model: "test-model",
  temperature: 0.7,
};

async function createApp() {
  const mod = await import("../generation/index");
  const app = express();
  app.use(express.json());
  app.use("/api/projects", mod.default);
  return app;
}

describe("Chat Routes", () => {
  let app: express.Express;

  beforeEach(async () => {
    vi.clearAllMocks();
    sseDataCalls.length = 0;
    sseCloseCalls.length = 0;
    app = await createApp();
  });

  describe("POST /:id/chat", () => {
    it("returns 400 for missing content", async () => {
      const res = await request(app)
        .post("/api/projects/proj1/chat")
        .send({ settings: validSettings });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid chat request");
      expect(res.body.details).toBeDefined();
    });

    it("returns 400 for empty content", async () => {
      const res = await request(app)
        .post("/api/projects/proj1/chat")
        .send({ content: "", settings: validSettings });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid chat request");
    });

    it("calls handleChat on valid request", async () => {
      mockChatGenerationService.handleChat.mockResolvedValue(undefined);

      await request(app)
        .post("/api/projects/proj1/chat")
        .send({ content: "Hello", settings: validSettings });

      expect(mockChatGenerationService.handleChat).toHaveBeenCalledWith(
        "proj1",
        "Hello",
        expect.objectContaining({ model: "test-model" }),
        expect.objectContaining({ write: expect.any(Function), isConnected: expect.any(Function) }),
        undefined
      );
    });

    it("closes SSE after successful chat", async () => {
      mockChatGenerationService.handleChat.mockResolvedValue(undefined);

      await request(app)
        .post("/api/projects/proj1/chat")
        .send({ content: "Hello", settings: validSettings });

      expect(sseCloseCalls.length).toBeGreaterThan(0);
    });

    it("sends error event when handleChat throws", async () => {
      mockChatGenerationService.handleChat.mockRejectedValue(new Error("LLM failed"));

      await request(app)
        .post("/api/projects/proj1/chat")
        .send({ content: "Hello", settings: validSettings });

      expect(sseDataCalls).toContainEqual(
        expect.objectContaining({ type: "error", error: "LLM failed" })
      );
      expect(sseCloseCalls.length).toBeGreaterThan(0);
    });
  });

  describe("POST /:id/refine", () => {
    it("returns 400 for missing refinement", async () => {
      const res = await request(app)
        .post("/api/projects/proj1/refine")
        .send({ settings: validSettings });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid request");
    });

    it("returns 400 for empty refinement", async () => {
      const res = await request(app)
        .post("/api/projects/proj1/refine")
        .send({ refinement: "", settings: validSettings });

      expect(res.status).toBe(400);
    });

    it("calls handleRefine on valid request", async () => {
      mockChatGenerationService.handleRefine.mockResolvedValue(undefined);

      await request(app)
        .post("/api/projects/proj1/refine")
        .send({ refinement: "Make it better", settings: validSettings });

      expect(mockChatGenerationService.handleRefine).toHaveBeenCalledWith(
        "proj1",
        "Make it better",
        expect.objectContaining({ model: "test-model" }),
        expect.any(Object)
      );
    });

    it("sends error event when handleRefine throws", async () => {
      mockChatGenerationService.handleRefine.mockRejectedValue(new Error("Refine failed"));

      await request(app)
        .post("/api/projects/proj1/refine")
        .send({ refinement: "Improve", settings: validSettings });

      expect(sseDataCalls).toContainEqual(
        expect.objectContaining({ type: "error", error: "Refine failed" })
      );
      expect(sseCloseCalls.length).toBeGreaterThan(0);
    });
  });
});
