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

vi.mock("../../lib/sse", () => ({
  createSSEConnection: vi.fn((_req: any, res: any) => ({
    sendData: vi.fn(),
    send: vi.fn(),
    close: vi.fn(() => { if (!res.writableEnded) res.end(); }),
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

const mockGenerateFullStack = vi.fn();
vi.mock("../../code-generator", () => ({
  generateFullStackProject: mockGenerateFullStack,
}));

const mockValidateGeneratedCode = vi.fn();
vi.mock("../../generators/validator", () => ({
  validateGeneratedCode: mockValidateGeneratedCode,
}));

vi.mock("../../llm-client", () => ({
  createLLMClient: vi.fn(),
  LLM_DEFAULTS: {
    temperature: { planner: 0.3, builder: 0.5 },
    maxTokens: { plan: 4000, fullStack: 8000, quickApp: 4000 },
  },
  getActiveLLMClient: vi.fn(() => ({
    client: { chat: { completions: { create: vi.fn() } } },
    isCloud: false,
  })),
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

vi.mock("../../services/chat-generation.service", () => ({
  chatGenerationService: { handleChat: vi.fn(), handleRefine: vi.fn() },
}));

vi.mock("../../db", () => ({ db: null }));

import express from "express";
import request from "supertest";

const validDataModel = {
  entities: [
    {
      id: "entity1",
      name: "User",
      fields: [{ id: "field1", name: "email", type: "email", required: true }],
    },
  ],
  enableDatabase: false,
};

async function createApp() {
  const mod = await import("../generation/index");
  const app = express();
  app.use(express.json());
  app.use("/api/projects", mod.default);
  return app;
}

describe("Plan-Build Routes", () => {
  let app: express.Express;

  beforeEach(async () => {
    vi.clearAllMocks();
    mockStorage.getProject.mockReset();
    mockStorage.updateProject.mockReset();
    mockStorage.addMessage.mockReset();
    mockGenerateFullStack.mockReset();
    mockValidateGeneratedCode.mockReset();
    app = await createApp();
  });

  describe("POST /:id/generate-fullstack", () => {
    it("returns 400 for missing projectName", async () => {
      const res = await request(app)
        .post("/api/projects/proj1/generate-fullstack")
        .send({ dataModel: validDataModel });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid request");
    });

    it("returns 400 for missing dataModel", async () => {
      const res = await request(app)
        .post("/api/projects/proj1/generate-fullstack")
        .send({ projectName: "MyApp" });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid request");
    });

    it("returns 404 when project not found", async () => {
      mockStorage.getProject.mockResolvedValue(null);

      const res = await request(app)
        .post("/api/projects/proj1/generate-fullstack")
        .send({ projectName: "MyApp", dataModel: validDataModel });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Project not found");
    });

    it("generates fullstack project successfully", async () => {
      const mockProject = { id: "proj1", name: "Test", messages: [] };
      mockStorage.getProject
        .mockResolvedValueOnce(mockProject)
        .mockResolvedValueOnce({ ...mockProject, generatedFiles: [{ path: "index.ts", content: "code" }] });
      mockGenerateFullStack.mockReturnValue([{ path: "index.ts", content: "code" }]);
      mockValidateGeneratedCode.mockReturnValue({ valid: true, errors: [], warnings: [] });

      const res = await request(app)
        .post("/api/projects/proj1/generate-fullstack")
        .send({ projectName: "MyApp", dataModel: validDataModel });

      expect(res.status).toBe(200);
      expect(mockGenerateFullStack).toHaveBeenCalledWith("MyApp", validDataModel);
      expect(mockStorage.updateProject).toHaveBeenCalled();
      expect(mockStorage.addMessage).toHaveBeenCalled();
    });
  });

  describe("POST /:id/plan/approve", () => {
    it("returns 404 when project not found", async () => {
      mockStorage.getProject.mockResolvedValue(null);

      const res = await request(app)
        .post("/api/projects/proj1/plan/approve")
        .send({});

      expect(res.status).toBe(404);
    });

    it("returns 400 when no plan exists", async () => {
      mockStorage.getProject.mockResolvedValue({ id: "proj1", plan: null });

      const res = await request(app)
        .post("/api/projects/proj1/plan/approve")
        .send({});

      expect(res.status).toBe(400);
    });

    it("approves plan successfully", async () => {
      const plan = { id: "plan1", summary: "Build app", steps: [], status: "draft" };
      mockStorage.getProject.mockResolvedValue({ id: "proj1", plan });
      mockStorage.updateProject.mockResolvedValue(undefined);

      const res = await request(app)
        .post("/api/projects/proj1/plan/approve")
        .send({});

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.plan.status).toBe("approved");
      expect(res.body.plan.approvedAt).toBeDefined();
    });
  });

  describe("POST /:id/build", () => {
    it("returns 404 when project not found", async () => {
      mockStorage.getProject.mockResolvedValue(null);

      const res = await request(app)
        .post("/api/projects/proj1/build")
        .send({});

      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Project not found");
    });

    it("returns 400 when no plan exists", async () => {
      mockStorage.getProject.mockResolvedValue({ id: "proj1", plan: null });

      const res = await request(app)
        .post("/api/projects/proj1/build")
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("No plan found. Create a plan first.");
    });

    it("returns 400 when plan is not approved", async () => {
      mockStorage.getProject.mockResolvedValue({
        id: "proj1",
        plan: { status: "draft", steps: [] },
      });

      const res = await request(app)
        .post("/api/projects/proj1/build")
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Plan must be approved before building.");
    });
  });

  describe("GET /:id/plan", () => {
    it("returns 404 when project not found", async () => {
      mockStorage.getProject.mockResolvedValue(null);

      const res = await request(app).get("/api/projects/proj1/plan");

      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Project not found");
    });

    it("returns plan when exists", async () => {
      const plan = { id: "plan1", summary: "Build app", steps: [] };
      mockStorage.getProject.mockResolvedValue({ id: "proj1", plan });

      const res = await request(app).get("/api/projects/proj1/plan");

      expect(res.status).toBe(200);
      expect(res.body.plan).toEqual(plan);
    });

    it("returns null plan when no plan exists", async () => {
      mockStorage.getProject.mockResolvedValue({ id: "proj1" });

      const res = await request(app).get("/api/projects/proj1/plan");

      expect(res.status).toBe(200);
      expect(res.body.plan).toBeNull();
    });
  });

  describe("DELETE /:id/plan", () => {
    it("returns 404 when project not found", async () => {
      mockStorage.getProject.mockResolvedValue(null);

      const res = await request(app).delete("/api/projects/proj1/plan");

      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Project not found");
    });

    it("deletes plan successfully", async () => {
      mockStorage.getProject.mockResolvedValue({ id: "proj1", plan: { id: "plan1" } });
      mockStorage.updateProject.mockResolvedValue(undefined);

      const res = await request(app).delete("/api/projects/proj1/plan");

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(mockStorage.updateProject).toHaveBeenCalledWith("proj1", { plan: undefined });
    });
  });

  describe("POST /:id/plan (SSE)", () => {
    it("returns 404 when project not found", async () => {
      mockStorage.getProject.mockResolvedValue(null);

      const res = await request(app)
        .post("/api/projects/proj1/plan")
        .send({ prompt: "Build a todo app" });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Project not found");
    });
  });
});
