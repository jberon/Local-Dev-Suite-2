import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../services/prompt-chunking.service", () => ({
  promptChunkingService: {
    getStats: vi.fn(),
    analyzeComplexity: vi.fn(),
    chunkPrompt: vi.fn(),
  },
}));
vi.mock("../../services/output-parser.service", () => ({
  outputParserService: {
    getStats: vi.fn(),
    parse: vi.fn(),
  },
}));
vi.mock("../../services/adaptive-temperature.service", () => ({
  adaptiveTemperatureService: {
    getStats: vi.fn(),
    getProfiles: vi.fn(),
    getRecommendedTemperature: vi.fn(),
    recordOutcome: vi.fn(),
    getModelStats: vi.fn(),
  },
}));
vi.mock("../../services/conversation-memory.service", () => ({
  conversationMemoryService: {
    getStats: vi.fn(),
    compressHistory: vi.fn(),
    getProjectState: vi.fn(),
    buildContextPrompt: vi.fn(),
  },
}));
vi.mock("../../services/smart-retry.service", () => ({
  smartRetryService: {
    getStats: vi.fn(),
    detectFailureMode: vi.fn(),
    getRetryPrompt: vi.fn(),
  },
}));
vi.mock("../../services/code-quality-pipeline.service", () => ({
  codeQualityPipelineService: {
    getStats: vi.fn(),
    analyzeAndFix: vi.fn(),
  },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));

import { promptChunkingService } from "../../services/prompt-chunking.service";
import { outputParserService } from "../../services/output-parser.service";
import { adaptiveTemperatureService } from "../../services/adaptive-temperature.service";
import { conversationMemoryService } from "../../services/conversation-memory.service";
import { smartRetryService } from "../../services/smart-retry.service";
import { codeQualityPipelineService } from "../../services/code-quality-pipeline.service";
import { registerIntelligenceRoutes } from "../optimization/intelligence.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  registerIntelligenceRoutes(router);
  app.use(router);
  return app;
}

describe("intelligence routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("GET /intelligence/stats", () => {
    it("should return combined stats", async () => {
      vi.mocked(promptChunkingService.getStats).mockReturnValue({ total: 1 } as any);
      vi.mocked(outputParserService.getStats).mockReturnValue({ total: 2 } as any);
      vi.mocked(adaptiveTemperatureService.getStats).mockReturnValue({ total: 3 } as any);
      vi.mocked(conversationMemoryService.getStats).mockReturnValue({ total: 4 } as any);
      vi.mocked(smartRetryService.getStats).mockReturnValue({ total: 5 } as any);
      vi.mocked(codeQualityPipelineService.getStats).mockReturnValue({ total: 6 } as any);

      const res = await request(app).get("/intelligence/stats");
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("promptChunking");
      expect(res.body).toHaveProperty("outputParser");
      expect(res.body).toHaveProperty("adaptiveTemperature");
      expect(res.body).toHaveProperty("conversationMemory");
      expect(res.body).toHaveProperty("smartRetry");
      expect(res.body).toHaveProperty("codeQuality");
    });
  });

  describe("POST /intelligence/analyze-complexity", () => {
    it("should analyze prompt complexity", async () => {
      vi.mocked(promptChunkingService.analyzeComplexity).mockReturnValue({ score: 5 } as any);

      const res = await request(app).post("/intelligence/analyze-complexity").send({ prompt: "build an app" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ score: 5 });
    });

    it("should return 400 without prompt", async () => {
      const res = await request(app).post("/intelligence/analyze-complexity").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("POST /intelligence/chunk-prompt", () => {
    it("should chunk a prompt", async () => {
      vi.mocked(promptChunkingService.chunkPrompt).mockReturnValue({ chunks: ["a", "b"] } as any);

      const res = await request(app).post("/intelligence/chunk-prompt").send({ prompt: "build" });
      expect(res.status).toBe(200);
      expect(res.body.chunks).toHaveLength(2);
    });

    it("should return 400 without prompt", async () => {
      const res = await request(app).post("/intelligence/chunk-prompt").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("POST /intelligence/parse-output", () => {
    it("should parse output", async () => {
      vi.mocked(outputParserService.parse).mockReturnValue({ files: [] } as any);

      const res = await request(app).post("/intelligence/parse-output").send({ output: "some output" });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("files");
    });

    it("should return 400 without output", async () => {
      const res = await request(app).post("/intelligence/parse-output").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /intelligence/temperature/profiles", () => {
    it("should return temperature profiles", async () => {
      vi.mocked(adaptiveTemperatureService.getProfiles).mockReturnValue([{ name: "default" }] as any);

      const res = await request(app).get("/intelligence/temperature/profiles");
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe("GET /intelligence/temperature/recommend", () => {
    it("should recommend temperature", async () => {
      vi.mocked(adaptiveTemperatureService.getRecommendedTemperature).mockReturnValue({ temperature: 0.7 } as any);

      const res = await request(app).get("/intelligence/temperature/recommend?model=gpt4&taskType=code-generation");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ temperature: 0.7 });
    });

    it("should return 400 without required params", async () => {
      const res = await request(app).get("/intelligence/temperature/recommend");
      expect(res.status).toBe(400);
    });
  });

  describe("POST /intelligence/temperature/record", () => {
    it("should record outcome", async () => {
      const res = await request(app).post("/intelligence/temperature/record").send({
        taskType: "code-generation",
        model: "gpt4",
        temperature: 0.7,
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
    });

    it("should return 400 with missing fields", async () => {
      const res = await request(app).post("/intelligence/temperature/record").send({ taskType: "code" });
      expect(res.status).toBe(400);
    });
  });

  describe("GET /intelligence/temperature/model/:model", () => {
    it("should return model stats", async () => {
      vi.mocked(adaptiveTemperatureService.getModelStats).mockReturnValue({ avg: 0.5 } as any);

      const res = await request(app).get("/intelligence/temperature/model/gpt4");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ avg: 0.5 });
    });
  });

  describe("POST /intelligence/memory/compress", () => {
    it("should compress conversation history", async () => {
      vi.mocked(conversationMemoryService.compressHistory).mockReturnValue({ compressed: true } as any);

      const res = await request(app).post("/intelligence/memory/compress").send({
        projectId: "p1",
        messages: [{ role: "user", content: "hello" }],
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ compressed: true });
    });

    it("should return 400 without required fields", async () => {
      const res = await request(app).post("/intelligence/memory/compress").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /intelligence/memory/project/:projectId", () => {
    it("should return project state", async () => {
      vi.mocked(conversationMemoryService.getProjectState).mockReturnValue({ id: "p1" } as any);

      const res = await request(app).get("/intelligence/memory/project/p1");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ id: "p1" });
    });

    it("should return 404 when not found", async () => {
      vi.mocked(conversationMemoryService.getProjectState).mockReturnValue(null as any);

      const res = await request(app).get("/intelligence/memory/project/unknown");
      expect(res.status).toBe(404);
    });
  });

  describe("POST /intelligence/memory/context-prompt", () => {
    it("should return context prompt", async () => {
      vi.mocked(conversationMemoryService.compressHistory).mockReturnValue({ compressionRatio: 0.5 } as any);
      vi.mocked(conversationMemoryService.buildContextPrompt).mockReturnValue("context prompt");

      const res = await request(app).post("/intelligence/memory/context-prompt").send({
        projectId: "p1",
        messages: [],
      });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("contextPrompt");
      expect(res.body).toHaveProperty("compressionRatio");
    });
  });

  describe("POST /intelligence/retry/detect-failure", () => {
    it("should detect failure mode", async () => {
      vi.mocked(smartRetryService.detectFailureMode).mockReturnValue("truncated" as any);

      const res = await request(app).post("/intelligence/retry/detect-failure").send({
        output: "partial output",
        originalPrompt: "build an app",
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ failureMode: "truncated" });
    });

    it("should return 400 without originalPrompt", async () => {
      const res = await request(app).post("/intelligence/retry/detect-failure").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("POST /intelligence/retry/get-prompt", () => {
    it("should return retry prompt", async () => {
      vi.mocked(smartRetryService.getRetryPrompt).mockReturnValue({ prompt: "retry" } as any);

      const res = await request(app).post("/intelligence/retry/get-prompt").send({
        originalPrompt: "build",
        failureMode: "truncated",
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ prompt: "retry" });
    });

    it("should return 400 with missing fields", async () => {
      const res = await request(app).post("/intelligence/retry/get-prompt").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /intelligence/retry/stats", () => {
    it("should return retry stats", async () => {
      vi.mocked(smartRetryService.getStats).mockReturnValue({ retries: 10 } as any);

      const res = await request(app).get("/intelligence/retry/stats");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ retries: 10 });
    });
  });

  describe("POST /intelligence/quality/analyze", () => {
    it("should analyze code quality", async () => {
      vi.mocked(codeQualityPipelineService.analyzeAndFix).mockResolvedValue({ issues: [] } as any);

      const res = await request(app).post("/intelligence/quality/analyze").send({
        code: "const x = 1;",
        language: "typescript",
      });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("issues");
    });

    it("should return 400 without code", async () => {
      const res = await request(app).post("/intelligence/quality/analyze").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /intelligence/quality/stats", () => {
    it("should return quality stats", async () => {
      vi.mocked(codeQualityPipelineService.getStats).mockReturnValue({ analyzed: 5 } as any);

      const res = await request(app).get("/intelligence/quality/stats");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ analyzed: 5 });
    });
  });
});
