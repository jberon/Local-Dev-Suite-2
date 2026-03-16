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

const mockStorage = {
  getProject: vi.fn(),
  updateProject: vi.fn(),
  addMessage: vi.fn(),
};

vi.mock("../../storage", () => ({
  storage: mockStorage,
}));

vi.mock("../../llm-client", () => ({
  createLLMClient: vi.fn(),
  LLM_DEFAULTS: {
    temperature: { planner: 0.3, builder: 0.5 },
    maxTokens: { plan: 4000, fullStack: 8000, quickApp: 4000 },
  },
  getActiveLLMClient: vi.fn(),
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

const mockOrchestrator = {
  run: vi.fn(),
  abort: vi.fn(),
};

vi.mock("../../services/orchestrator.service", () => ({
  createOrchestrator: vi.fn(() => mockOrchestrator),
}));

const mockProductionOrchestrator = {
  run: vi.fn(),
  abort: vi.fn(),
};

vi.mock("../../services/production-orchestrator.service", () => ({
  createProductionOrchestrator: vi.fn(() => mockProductionOrchestrator),
}));

vi.mock("../../lib/validation", () => ({
  validateBody: vi.fn(),
}));

vi.mock("../../services/code-quality-pipeline.service", () => ({
  codeQualityPipelineService: { analyzeAndFix: vi.fn() },
}));

vi.mock("../../services/chat-generation.service", () => ({
  chatGenerationService: { handleChat: vi.fn(), handleRefine: vi.fn() },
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

describe("Team Routes", () => {
  let app: express.Express;

  beforeEach(async () => {
    vi.clearAllMocks();
    sseDataCalls.length = 0;
    sseCloseCalls.length = 0;
    app = await createApp();
  });

  describe("POST /:id/dream-team", () => {
    it("returns 400 for missing content", async () => {
      const res = await request(app)
        .post("/api/projects/proj1/dream-team")
        .send({ settings: validSettings });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid request");
      expect(res.body.details).toBeDefined();
    });

    it("returns 400 for empty content", async () => {
      const res = await request(app)
        .post("/api/projects/proj1/dream-team")
        .send({ content: "", settings: validSettings });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid request");
    });

    it("returns 404 when project not found", async () => {
      mockStorage.getProject.mockResolvedValue(null);

      const res = await request(app)
        .post("/api/projects/proj1/dream-team")
        .send({ content: "Build an app", settings: validSettings });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Project not found");
    });

    it("runs orchestrator on valid request with successful result", async () => {
      const mockProject = { id: "proj1", name: "Test", messages: [], generatedCode: "" };
      mockStorage.getProject
        .mockResolvedValueOnce(mockProject)
        .mockResolvedValueOnce(mockProject);
      mockStorage.addMessage.mockResolvedValue(undefined);
      mockStorage.updateProject.mockResolvedValue(undefined);
      mockOrchestrator.run.mockResolvedValue({
        success: true,
        code: "function App() { return <div>Hello</div>; }",
        summary: "Built successfully",
      });

      await request(app)
        .post("/api/projects/proj1/dream-team")
        .send({ content: "Build an app", settings: validSettings });

      expect(mockOrchestrator.run).toHaveBeenCalled();
      expect(mockOrchestrator.run.mock.calls[0][0]).toBe("Build an app");
      expect(mockStorage.updateProject).toHaveBeenCalled();
      expect(sseDataCalls).toContainEqual(
        expect.objectContaining({ type: "done", success: true })
      );
      expect(sseCloseCalls.length).toBeGreaterThan(0);
    });

    it("handles orchestrator failure result", async () => {
      const mockProject = { id: "proj1", name: "Test", messages: [] };
      mockStorage.getProject
        .mockResolvedValueOnce(mockProject)
        .mockResolvedValueOnce(mockProject);
      mockStorage.addMessage.mockResolvedValue(undefined);
      mockOrchestrator.run.mockResolvedValue({
        success: false,
        code: null,
        summary: "Something went wrong",
      });

      await request(app)
        .post("/api/projects/proj1/dream-team")
        .send({ content: "Build an app", settings: validSettings });

      expect(sseDataCalls).toContainEqual(
        expect.objectContaining({ type: "done", success: false })
      );
    });
  });

  describe("POST /:id/production", () => {
    it("returns 400 for missing content", async () => {
      const res = await request(app)
        .post("/api/projects/proj1/production")
        .send({ settings: validSettings });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid request");
    });

    it("returns 400 for empty content", async () => {
      const res = await request(app)
        .post("/api/projects/proj1/production")
        .send({ content: "", settings: validSettings });

      expect(res.status).toBe(400);
    });

    it("returns 404 when project not found", async () => {
      mockStorage.getProject.mockResolvedValue(null);

      const res = await request(app)
        .post("/api/projects/proj1/production")
        .send({ content: "Build production app", settings: validSettings });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Project not found");
    });

    it("runs production orchestrator on valid request", async () => {
      const mockProject = { id: "proj1", name: "Test", messages: [] };
      mockStorage.getProject
        .mockResolvedValueOnce(mockProject)
        .mockResolvedValueOnce(mockProject);
      mockStorage.addMessage.mockResolvedValue(undefined);
      mockStorage.updateProject.mockResolvedValue(undefined);
      mockProductionOrchestrator.run.mockResolvedValue({
        success: true,
        files: [{ path: "App.tsx", content: "code" }],
        summary: "Production build done",
        qualityScore: 95,
      });

      await request(app)
        .post("/api/projects/proj1/production")
        .send({ content: "Build production app", settings: validSettings });

      expect(mockProductionOrchestrator.run).toHaveBeenCalledWith("Build production app");
      expect(sseDataCalls).toContainEqual(
        expect.objectContaining({ type: "done", success: true, qualityScore: 95 })
      );
      expect(sseCloseCalls.length).toBeGreaterThan(0);
    });

    it("handles production orchestrator failure", async () => {
      const mockProject = { id: "proj1", name: "Test", messages: [] };
      mockStorage.getProject
        .mockResolvedValueOnce(mockProject)
        .mockResolvedValueOnce(mockProject);
      mockStorage.addMessage.mockResolvedValue(undefined);
      mockProductionOrchestrator.run.mockResolvedValue({
        success: false,
        files: [],
        summary: "Build failed",
        qualityScore: 0,
      });

      await request(app)
        .post("/api/projects/proj1/production")
        .send({ content: "Build production app", settings: validSettings });

      expect(sseDataCalls).toContainEqual(
        expect.objectContaining({ type: "done", success: false })
      );
    });
  });
});
