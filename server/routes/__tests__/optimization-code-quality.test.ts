import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../services/parallel-generation.service", () => ({
  parallelGenerationService: {
    prepareFileTasks: vi.fn(),
    createBatches: vi.fn(),
  },
}));
vi.mock("../../services/live-syntax-validator.service", () => ({
  liveSyntaxValidatorService: {
    validateStreaming: vi.fn(),
  },
}));
vi.mock("../../services/code-style-enforcer.service", () => ({
  codeStyleEnforcerService: {
    formatCode: vi.fn(),
    formatMultipleFiles: vi.fn(),
  },
}));
vi.mock("../../services/error-learning.service", () => ({
  errorLearningService: {
    recordError: vi.fn(),
    getInsights: vi.fn(),
    getPreventionPrompt: vi.fn(),
    getModelReport: vi.fn(),
  },
}));
vi.mock("../../services/context-manager.service", () => ({
  contextBudgetService: {
    getM4OptimizedPreset: vi.fn(),
    calculateM4OptimizedAllocation: vi.fn(),
    getOptimalTemperature: vi.fn(),
  },
}));
vi.mock("../../services/unified-autofix.service", () => ({
  unifiedAutoFixService: {
    validateAndFix: vi.fn(),
    enhancePreGeneration: vi.fn(),
    buildFixPrompt: vi.fn(),
    getStatistics: vi.fn(),
    getFixHistory: vi.fn(),
    getConfig: vi.fn(),
    configure: vi.fn(),
  },
}));

import { liveSyntaxValidatorService } from "../../services/live-syntax-validator.service";
import { codeStyleEnforcerService } from "../../services/code-style-enforcer.service";
import { errorLearningService } from "../../services/error-learning.service";
import { contextBudgetService } from "../../services/context-manager.service";
import { parallelGenerationService } from "../../services/parallel-generation.service";
import { unifiedAutoFixService } from "../../services/unified-autofix.service";
import codeQualityRouter from "../optimization/code-quality.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(codeQualityRouter);
  return app;
}

describe("code-quality routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("POST /validate-syntax", () => {
    it("should validate syntax", async () => {
      const mockResult = { valid: true, errors: [] };
      vi.mocked(liveSyntaxValidatorService.validateStreaming).mockReturnValue(mockResult as any);

      const res = await request(app).post("/validate-syntax").send({ code: "const x = 1;" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });

    it("should return 400 for missing code", async () => {
      const res = await request(app).post("/validate-syntax").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("POST /format-code", () => {
    it("should format code", async () => {
      const mockResult = { formatted: "const x = 1;\n" };
      vi.mocked(codeStyleEnforcerService.formatCode).mockReturnValue(mockResult as any);

      const res = await request(app).post("/format-code").send({ code: "const x=1" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });
  });

  describe("POST /format-files", () => {
    it("should format multiple files", async () => {
      const mockResults = [{ path: "a.ts", formatted: true }];
      vi.mocked(codeStyleEnforcerService.formatMultipleFiles).mockReturnValue(mockResults as any);

      const res = await request(app).post("/format-files").send({ files: [{ path: "a.ts", content: "x" }] });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResults);
    });

    it("should return 400 for missing files", async () => {
      const res = await request(app).post("/format-files").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("POST /error-learning/record", () => {
    it("should record an error", async () => {
      const res = await request(app).post("/error-learning/record").send({ error: "TypeError" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
    });

    it("should return 400 for missing error", async () => {
      const res = await request(app).post("/error-learning/record").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /error-learning/insights", () => {
    it("should return insights", async () => {
      const mockInsights = { patterns: [] };
      vi.mocked(errorLearningService.getInsights).mockReturnValue(mockInsights as any);

      const res = await request(app).get("/error-learning/insights");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockInsights);
    });
  });

  describe("GET /error-learning/prevention-prompt", () => {
    it("should return prevention prompt", async () => {
      vi.mocked(errorLearningService.getPreventionPrompt).mockReturnValue("avoid null");

      const res = await request(app).get("/error-learning/prevention-prompt?model=gpt-4");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ prompt: "avoid null" });
    });
  });

  describe("GET /context-budget/preset/:model", () => {
    it("should return preset for model", async () => {
      const mockPreset = { maxTokens: 8000 };
      vi.mocked(contextBudgetService.getM4OptimizedPreset).mockReturnValue(mockPreset as any);

      const res = await request(app).get("/context-budget/preset/gpt-4");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockPreset);
    });

    it("should return error when no preset found", async () => {
      vi.mocked(contextBudgetService.getM4OptimizedPreset).mockReturnValue(null as any);

      const res = await request(app).get("/context-budget/preset/unknown");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ error: "No preset found for model" });
    });
  });

  describe("POST /context-budget/allocate", () => {
    it("should allocate context budget", async () => {
      vi.mocked(contextBudgetService.calculateM4OptimizedAllocation).mockReturnValue({ tokens: 4000 } as any);
      vi.mocked(contextBudgetService.getOptimalTemperature).mockReturnValue(0.7 as any);

      const res = await request(app).post("/context-budget/allocate").send({
        model: "gpt-4",
        taskProfile: "coding",
      });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("allocation");
      expect(res.body).toHaveProperty("temperature");
    });

    it("should return 400 for missing fields", async () => {
      const res = await request(app).post("/context-budget/allocate").send({ model: "gpt-4" });
      expect(res.status).toBe(400);
    });
  });

  describe("POST /parallel/analyze", () => {
    it("should analyze parallel tasks", async () => {
      vi.mocked(parallelGenerationService.prepareFileTasks).mockReturnValue([{ id: 1 }] as any);
      vi.mocked(parallelGenerationService.createBatches).mockReturnValue([[{ id: 1 }]] as any);

      const res = await request(app).post("/parallel/analyze").send({ files: ["file1.ts"] });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("tasks");
      expect(res.body).toHaveProperty("batches");
      expect(res.body).toHaveProperty("estimatedSpeedup");
    });
  });

  describe("POST /autofix/validate-and-fix", () => {
    it("should validate and fix code", async () => {
      const mockResult = { wasFixed: false, errorsFound: 0, errorsFixed: 0 };
      vi.mocked(unifiedAutoFixService.validateAndFix).mockReturnValue(mockResult as any);

      const res = await request(app).post("/autofix/validate-and-fix").send({ code: "const x = 1;" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });

    it("should return 400 for missing code", async () => {
      const res = await request(app).post("/autofix/validate-and-fix").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("POST /autofix/enhance-prompt", () => {
    it("should enhance prompt", async () => {
      const mockResult = { enhanced: "better prompt" };
      vi.mocked(unifiedAutoFixService.enhancePreGeneration).mockReturnValue(mockResult as any);

      const res = await request(app).post("/autofix/enhance-prompt").send({ prompt: "do something" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });
  });

  describe("POST /autofix/build-fix-prompt", () => {
    it("should build fix prompt", async () => {
      vi.mocked(unifiedAutoFixService.buildFixPrompt).mockReturnValue("fix this");

      const res = await request(app).post("/autofix/build-fix-prompt").send({
        code: "const x = 1;",
        errors: [{ line: 1, message: "error" }],
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ fixPrompt: "fix this" });
    });

    it("should return 400 for missing code", async () => {
      const res = await request(app).post("/autofix/build-fix-prompt").send({ errors: [] });
      expect(res.status).toBe(400);
    });
  });

  describe("GET /autofix/statistics", () => {
    it("should return statistics", async () => {
      const mockStats = { totalFixes: 10 };
      vi.mocked(unifiedAutoFixService.getStatistics).mockReturnValue(mockStats as any);

      const res = await request(app).get("/autofix/statistics");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockStats);
    });
  });

  describe("GET /autofix/history", () => {
    it("should return fix history", async () => {
      const mockHistory = [{ id: 1 }];
      vi.mocked(unifiedAutoFixService.getFixHistory).mockReturnValue(mockHistory as any);

      const res = await request(app).get("/autofix/history?limit=10");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ history: mockHistory, count: 1 });
    });
  });

  describe("GET /autofix/config", () => {
    it("should return config", async () => {
      const mockConfig = { enabled: true };
      vi.mocked(unifiedAutoFixService.getConfig).mockReturnValue(mockConfig as any);

      const res = await request(app).get("/autofix/config");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockConfig);
    });
  });

  describe("POST /autofix/config", () => {
    it("should update config", async () => {
      vi.mocked(unifiedAutoFixService.getConfig).mockReturnValue({ enabled: false } as any);

      const res = await request(app).post("/autofix/config").send({ enabled: false });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true, config: { enabled: false } });
    });
  });

  describe("GET /error-learning/model-report/:modelName", () => {
    it("should return model report", async () => {
      const mockReport = { errors: 5 };
      vi.mocked(errorLearningService.getModelReport).mockReturnValue(mockReport as any);

      const res = await request(app).get("/error-learning/model-report/gpt-4");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockReport);
    });
  });

  describe("POST /autofix/validate-and-fix-multiple", () => {
    it("should validate and fix multiple files", async () => {
      vi.mocked(unifiedAutoFixService.validateAndFix).mockReturnValue({
        wasFixed: false,
        errorsFound: 0,
        errorsFixed: 0,
      } as any);

      const res = await request(app).post("/autofix/validate-and-fix-multiple").send({
        files: [{ path: "a.ts", content: "const x = 1;" }],
      });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("results");
      expect(res.body).toHaveProperty("summary");
      expect(res.body.summary.totalFiles).toBe(1);
    });

    it("should return 400 for invalid files format", async () => {
      const res = await request(app).post("/autofix/validate-and-fix-multiple").send({
        files: [{ invalid: true }],
      });
      expect(res.status).toBe(400);
    });
  });
});
