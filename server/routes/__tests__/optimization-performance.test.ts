import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../services/performance-profiler.service", () => ({
  performanceProfilerService: {
    trackOperation: vi.fn(),
    getStats: vi.fn(),
    getCategoryStats: vi.fn(),
    getActiveOperations: vi.fn(),
    exportMetrics: vi.fn(),
    clearMetrics: vi.fn(),
  },
}));
vi.mock("../../services/user-preference-learning.service", () => ({
  userPreferenceLearningService: {
    trackModification: vi.fn(),
    getPreferences: vi.fn(),
    getPromptEnhancements: vi.fn(),
  },
}));
vi.mock("../../services/style-memory.service", () => ({
  styleMemoryService: {
    analyzeAndRemember: vi.fn(),
    getProfile: vi.fn(),
    getStyleGuide: vi.fn(),
  },
}));
vi.mock("../../services/feedback-loop.service", () => ({
  feedbackLoopService: {
    recordFeedback: vi.fn(),
    getStats: vi.fn(),
    refinePrompt: vi.fn(),
  },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));

import { performanceProfilerService } from "../../services/performance-profiler.service";
import { userPreferenceLearningService } from "../../services/user-preference-learning.service";
import { styleMemoryService } from "../../services/style-memory.service";
import { feedbackLoopService } from "../../services/feedback-loop.service";
import { registerPerformanceRoutes } from "../optimization/performance.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  registerPerformanceRoutes(router);
  app.use(router);
  return app;
}

describe("performance routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("POST /performance/track", () => {
    it("should track a performance operation", async () => {
      vi.mocked(performanceProfilerService.trackOperation).mockResolvedValue({ duration: 100 } as any);

      const res = await request(app).post("/performance/track").send({
        name: "test-op",
        category: "llm_generation",
        duration: 100,
        success: true,
      });
      expect(res.status).toBe(200);
      expect(res.body.tracked).toBe(true);
      expect(res.body.operation.name).toBe("test-op");
    });

    it("should return 400 with invalid body", async () => {
      const res = await request(app).post("/performance/track").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /performance/stats", () => {
    it("should return performance stats", async () => {
      vi.mocked(performanceProfilerService.getStats).mockReturnValue({ ops: 50 } as any);

      const res = await request(app).get("/performance/stats");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ops: 50 });
    });

    it("should accept timeWindow query param", async () => {
      vi.mocked(performanceProfilerService.getStats).mockReturnValue({} as any);

      await request(app).get("/performance/stats?timeWindow=60000");
      expect(performanceProfilerService.getStats).toHaveBeenCalledWith(60000);
    });
  });

  describe("GET /performance/category/:category", () => {
    it("should return category stats", async () => {
      vi.mocked(performanceProfilerService.getCategoryStats).mockReturnValue({ avg: 50 } as any);

      const res = await request(app).get("/performance/category/llm_generation");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ avg: 50 });
    });

    it("should return message when no data", async () => {
      vi.mocked(performanceProfilerService.getCategoryStats).mockReturnValue(null as any);

      const res = await request(app).get("/performance/category/unknown");
      expect(res.status).toBe(200);
      expect(res.body.message).toBe("No data for this category");
    });
  });

  describe("GET /performance/active", () => {
    it("should return active operations", async () => {
      vi.mocked(performanceProfilerService.getActiveOperations).mockReturnValue([{ name: "op1" }] as any);

      const res = await request(app).get("/performance/active");
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
    });
  });

  describe("GET /performance/export", () => {
    it("should export metrics as JSON", async () => {
      vi.mocked(performanceProfilerService.exportMetrics).mockReturnValue('{"data":[]}');

      const res = await request(app).get("/performance/export?format=json");
      expect(res.status).toBe(200);
    });

    it("should export metrics as CSV", async () => {
      vi.mocked(performanceProfilerService.exportMetrics).mockReturnValue("name,duration\nop1,100");

      const res = await request(app).get("/performance/export?format=csv");
      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toContain("text/csv");
    });
  });

  describe("DELETE /performance/metrics", () => {
    it("should clear metrics", async () => {
      const res = await request(app).delete("/performance/metrics");
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(performanceProfilerService.clearMetrics).toHaveBeenCalled();
    });
  });

  describe("POST /preferences/track", () => {
    it("should track user preference modification", async () => {
      const res = await request(app).post("/preferences/track").send({
        projectId: "p1",
        originalCode: "const a = 1",
        modifiedCode: "const a = 2",
        filePath: "src/index.ts",
        changeType: "modification",
      });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it("should return 400 with invalid body", async () => {
      const res = await request(app).post("/preferences/track").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /preferences/:projectId", () => {
    it("should return project preferences", async () => {
      vi.mocked(userPreferenceLearningService.getPreferences).mockReturnValue({ style: "tabs" } as any);

      const res = await request(app).get("/preferences/p1");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ style: "tabs" });
    });
  });

  describe("GET /preferences/:projectId/prompt-enhancements", () => {
    it("should return prompt enhancements", async () => {
      vi.mocked(userPreferenceLearningService.getPromptEnhancements).mockReturnValue(["use tabs"] as any);

      const res = await request(app).get("/preferences/p1/prompt-enhancements");
      expect(res.status).toBe(200);
      expect(res.body.enhancements).toEqual(["use tabs"]);
    });
  });

  describe("POST /style-memory/analyze", () => {
    it("should analyze style", async () => {
      vi.mocked(styleMemoryService.analyzeAndRemember).mockReturnValue({ conventions: [] } as any);

      const res = await request(app).post("/style-memory/analyze").send({
        projectId: "p1",
        files: [{ path: "a.ts", content: "code" }],
      });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("conventions");
    });

    it("should return 400 with invalid body", async () => {
      const res = await request(app).post("/style-memory/analyze").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /style-memory/:projectId", () => {
    it("should return style profile", async () => {
      vi.mocked(styleMemoryService.getProfile).mockReturnValue({ indent: "tabs" } as any);

      const res = await request(app).get("/style-memory/p1");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ indent: "tabs" });
    });

    it("should return message when no profile", async () => {
      vi.mocked(styleMemoryService.getProfile).mockReturnValue(null as any);

      const res = await request(app).get("/style-memory/unknown");
      expect(res.status).toBe(200);
      expect(res.body.message).toBe("No profile found");
    });
  });

  describe("GET /style-memory/:projectId/guide", () => {
    it("should return style guide", async () => {
      vi.mocked(styleMemoryService.getStyleGuide).mockReturnValue("Use 2 spaces");

      const res = await request(app).get("/style-memory/p1/guide");
      expect(res.status).toBe(200);
      expect(res.body.guide).toBe("Use 2 spaces");
    });
  });

  describe("POST /feedback", () => {
    it("should record feedback", async () => {
      vi.mocked(feedbackLoopService.recordFeedback).mockReturnValue({ id: "f1" } as any);

      const res = await request(app).post("/feedback").send({
        projectId: "p1",
        generationId: "g1",
        rating: 5,
        originalPrompt: "build",
        generatedCode: "code",
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ id: "f1" });
    });

    it("should return 400 with invalid body", async () => {
      const res = await request(app).post("/feedback").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /feedback/stats", () => {
    it("should return feedback stats", async () => {
      vi.mocked(feedbackLoopService.getStats).mockReturnValue({ total: 10 } as any);

      const res = await request(app).get("/feedback/stats");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ total: 10 });
    });
  });

  describe("POST /feedback/refine-prompt", () => {
    it("should refine a prompt", async () => {
      vi.mocked(feedbackLoopService.refinePrompt).mockReturnValue("refined prompt");

      const res = await request(app).post("/feedback/refine-prompt").send({ prompt: "build" });
      expect(res.status).toBe(200);
      expect(res.body.refinedPrompt).toBe("refined prompt");
    });

    it("should return 400 without prompt", async () => {
      const res = await request(app).post("/feedback/refine-prompt").send({});
      expect(res.status).toBe(400);
    });
  });
});
