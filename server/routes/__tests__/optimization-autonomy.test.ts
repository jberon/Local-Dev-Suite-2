import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../services/autonomy-level.service", () => ({
  autonomyLevelService: {
    getAllLevels: vi.fn(),
    getConfig: vi.fn(),
    setLevel: vi.fn(),
    setCustomConfig: vi.fn(),
    canPerformAction: vi.fn(),
    getBehavior: vi.fn(),
    startSession: vi.fn(),
    endSession: vi.fn(),
    isSessionActive: vi.fn(),
    getSessionTimeRemaining: vi.fn(),
    getStats: vi.fn(),
  },
}));

import { autonomyLevelService } from "../../services/autonomy-level.service";
import { registerAutonomyRoutes } from "../optimization/autonomy.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  registerAutonomyRoutes(router);
  app.use(router);
  return app;
}

describe("autonomy routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("GET /autonomy/levels", () => {
    it("should return all levels", async () => {
      const mockLevels = [{ id: "low", name: "Low" }];
      vi.mocked(autonomyLevelService.getAllLevels).mockReturnValue(mockLevels as any);

      const res = await request(app).get("/autonomy/levels");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockLevels);
    });
  });

  describe("GET /autonomy", () => {
    it("should return config", async () => {
      const mockConfig = { level: "medium" };
      vi.mocked(autonomyLevelService.getConfig).mockReturnValue(mockConfig as any);

      const res = await request(app).get("/autonomy");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockConfig);
    });

    it("should pass projectId query param", async () => {
      vi.mocked(autonomyLevelService.getConfig).mockReturnValue({} as any);

      await request(app).get("/autonomy?projectId=proj-1");
      expect(autonomyLevelService.getConfig).toHaveBeenCalledWith("proj-1");
    });
  });

  describe("PUT /autonomy", () => {
    it("should set autonomy level", async () => {
      const res = await request(app).put("/autonomy").send({ level: "high" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true, level: "high" });
      expect(autonomyLevelService.setLevel).toHaveBeenCalledWith("high", undefined);
    });

    it("should return 400 for invalid body", async () => {
      const res = await request(app).put("/autonomy").send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid request");
    });
  });

  describe("PUT /autonomy/custom", () => {
    it("should set custom config", async () => {
      const res = await request(app).put("/autonomy/custom").send({
        projectId: "proj-1",
        config: { autoFix: true },
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
    });

    it("should return 400 for missing projectId", async () => {
      const res = await request(app).put("/autonomy/custom").send({ config: {} });
      expect(res.status).toBe(400);
    });
  });

  describe("POST /autonomy/can-perform", () => {
    it("should check action permission", async () => {
      const mockResult = { allowed: true, reason: "ok" };
      vi.mocked(autonomyLevelService.canPerformAction).mockReturnValue(mockResult as any);

      const res = await request(app).post("/autonomy/can-perform").send({ action: "deploy" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });

    it("should return 400 for missing action", async () => {
      const res = await request(app).post("/autonomy/can-perform").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /autonomy/behavior", () => {
    it("should return behavior config", async () => {
      const mockBehavior = { autoApprove: false };
      vi.mocked(autonomyLevelService.getBehavior).mockReturnValue(mockBehavior as any);

      const res = await request(app).get("/autonomy/behavior");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockBehavior);
    });
  });

  describe("POST /autonomy/session/start", () => {
    it("should start a session", async () => {
      const res = await request(app).post("/autonomy/session/start").send({ projectId: "proj-1" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
      expect(autonomyLevelService.startSession).toHaveBeenCalledWith("proj-1");
    });

    it("should return 400 for missing projectId", async () => {
      const res = await request(app).post("/autonomy/session/start").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("POST /autonomy/session/end", () => {
    it("should end a session", async () => {
      const res = await request(app).post("/autonomy/session/end").send({ projectId: "proj-1" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
    });
  });

  describe("GET /autonomy/session/status", () => {
    it("should return session status", async () => {
      vi.mocked(autonomyLevelService.isSessionActive).mockReturnValue(true);
      vi.mocked(autonomyLevelService.getSessionTimeRemaining).mockReturnValue(30);

      const res = await request(app).get("/autonomy/session/status?projectId=proj-1");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ active: true, remainingMinutes: 30 });
    });
  });

  describe("GET /autonomy/stats", () => {
    it("should return stats", async () => {
      const mockStats = { totalSessions: 5 };
      vi.mocked(autonomyLevelService.getStats).mockReturnValue(mockStats as any);

      const res = await request(app).get("/autonomy/stats");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockStats);
    });
  });
});
