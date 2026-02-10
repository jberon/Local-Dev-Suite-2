import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../services/model-router.service", () => ({
  modelRouterService: {
    getConfig: vi.fn(),
    configure: vi.fn(),
    analyzeTask: vi.fn(),
    routeTask: vi.fn(),
    getRoutingExplanation: vi.fn(),
    getRoutingStats: vi.fn(),
  },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));

import { modelRouterService } from "../../services/model-router.service";
import modelRouterRouter from "../optimization/model-router.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(modelRouterRouter);
  return app;
}

describe("model-router routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("GET /config", () => {
    it("should return config", async () => {
      const mockConfig = { defaultModel: "gpt4", strategy: "auto" };
      vi.mocked(modelRouterService.getConfig).mockReturnValue(mockConfig as any);

      const res = await request(app).get("/config");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockConfig);
    });
  });

  describe("PUT /config", () => {
    it("should update config", async () => {
      const updatedConfig = { defaultModel: "claude", strategy: "manual" };
      vi.mocked(modelRouterService.getConfig).mockReturnValue(updatedConfig as any);

      const res = await request(app).put("/config").send({ defaultModel: "claude" });
      expect(res.status).toBe(200);
      expect(modelRouterService.configure).toHaveBeenCalled();
      expect(res.body).toEqual(updatedConfig);
    });
  });

  describe("POST /analyze", () => {
    it("should analyze a task", async () => {
      vi.mocked(modelRouterService.analyzeTask).mockReturnValue({ complexity: "high" } as any);

      const res = await request(app).post("/analyze").send({ prompt: "build an app" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ complexity: "high" });
    });

    it("should return 400 without prompt", async () => {
      const res = await request(app).post("/analyze").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("POST /route", () => {
    it("should route a task", async () => {
      vi.mocked(modelRouterService.routeTask).mockReturnValue({ model: "gpt4" } as any);
      vi.mocked(modelRouterService.getRoutingExplanation).mockReturnValue("Best for complex tasks");

      const res = await request(app).post("/route").send({ prompt: "build an app" });
      expect(res.status).toBe(200);
      expect(res.body.model).toBe("gpt4");
      expect(res.body.explanation).toBe("Best for complex tasks");
    });

    it("should return 400 without prompt", async () => {
      const res = await request(app).post("/route").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /stats", () => {
    it("should return routing stats", async () => {
      vi.mocked(modelRouterService.getRoutingStats).mockReturnValue({ totalRouted: 100 } as any);

      const res = await request(app).get("/stats");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ totalRouted: 100 });
    });
  });
});
