import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../services/build-mode.service", () => ({
  buildModeService: {
    getConfig: vi.fn(),
    setMode: vi.fn(),
    autoDetectMode: vi.fn(),
    getPromptModifiers: vi.fn(),
    getFastSettings: vi.fn(),
    setFastSettings: vi.fn(),
    getFullSettings: vi.fn(),
    setFullSettings: vi.fn(),
    getStats: vi.fn(),
    getAllProfiles: vi.fn(),
  },
}));
vi.mock("../../services/smart-model-routing.service", () => ({
  smartModelRoutingService: {
    routeTask: vi.fn().mockReturnValue({ complexityScore: 4 }),
  },
}));

import { buildModeService } from "../../services/build-mode.service";
import { smartModelRoutingService } from "../../services/smart-model-routing.service";
import { registerBuildModeRoutes } from "../optimization/build-mode.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  registerBuildModeRoutes(router);
  app.use(router);
  return app;
}

describe("build-mode routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("GET /build-mode", () => {
    it("should return build mode config", async () => {
      const mockConfig = { mode: "quick-fix", projectId: null };
      vi.mocked(buildModeService.getConfig).mockReturnValue(mockConfig as any);

      const res = await request(app).get("/build-mode");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockConfig);
    });

    it("should pass projectId query param", async () => {
      vi.mocked(buildModeService.getConfig).mockReturnValue({} as any);

      await request(app).get("/build-mode?projectId=proj-1");
      expect(buildModeService.getConfig).toHaveBeenCalledWith("proj-1");
    });
  });

  describe("GET /build-mode/profiles", () => {
    it("should return all profiles", async () => {
      const mockProfiles = [{ mode: "quick-fix" }, { mode: "build" }, { mode: "deep-build" }];
      vi.mocked(buildModeService.getAllProfiles).mockReturnValue(mockProfiles as any);

      const res = await request(app).get("/build-mode/profiles");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockProfiles);
    });
  });

  describe("PUT /build-mode", () => {
    it("should set build mode", async () => {
      const res = await request(app).put("/build-mode").send({ mode: "quick-fix" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true, mode: "quick-fix" });
      expect(buildModeService.setMode).toHaveBeenCalledWith("quick-fix", undefined, undefined);
    });

    it("should accept deep-build mode", async () => {
      const res = await request(app).put("/build-mode").send({ mode: "deep-build" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true, mode: "deep-build" });
    });

    it("should return 400 for missing mode", async () => {
      const res = await request(app).put("/build-mode").send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid request");
    });

    it("should return 400 for invalid mode value", async () => {
      const res = await request(app).put("/build-mode").send({ mode: "invalid" });
      expect(res.status).toBe(400);
    });
  });

  describe("POST /build-mode/detect", () => {
    it("should detect mode from prompt using smart routing", async () => {
      vi.mocked(buildModeService.autoDetectMode).mockReturnValue("quick-fix" as any);

      const res = await request(app).post("/build-mode/detect").send({ prompt: "quick fix" });
      expect(res.status).toBe(200);
      expect(res.body.suggestedMode).toBe("quick-fix");
      expect(res.body.complexityScore).toBeDefined();
      expect(smartModelRoutingService.routeTask).toHaveBeenCalledWith("quick fix", undefined, "local-model");
    });

    it("should pass explicit complexityScore when provided", async () => {
      vi.mocked(buildModeService.autoDetectMode).mockReturnValue("deep-build" as any);

      const res = await request(app).post("/build-mode/detect").send({ prompt: "build app", complexityScore: 8 });
      expect(res.status).toBe(200);
      expect(res.body.suggestedMode).toBe("deep-build");
      expect(res.body.complexityScore).toBe(8);
      expect(buildModeService.autoDetectMode).toHaveBeenCalledWith("build app", 8);
    });

    it("should return 400 for missing prompt", async () => {
      const res = await request(app).post("/build-mode/detect").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /build-mode/prompt-modifiers", () => {
    it("should return prompt modifiers", async () => {
      const mockModifiers = { prefix: "Build quickly", suffix: "", constraints: [] };
      vi.mocked(buildModeService.getPromptModifiers).mockReturnValue(mockModifiers as any);

      const res = await request(app).get("/build-mode/prompt-modifiers");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockModifiers);
    });
  });

  describe("GET /build-mode/fast-settings", () => {
    it("should return fast settings", async () => {
      const mockSettings = { skipTests: true };
      vi.mocked(buildModeService.getFastSettings).mockReturnValue(mockSettings as any);

      const res = await request(app).get("/build-mode/fast-settings");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockSettings);
    });
  });

  describe("PUT /build-mode/fast-settings", () => {
    it("should update fast settings", async () => {
      const res = await request(app).put("/build-mode/fast-settings").send({ skipTests: false });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
      expect(buildModeService.setFastSettings).toHaveBeenCalledWith({ skipTests: false });
    });
  });

  describe("GET /build-mode/full-settings", () => {
    it("should return full settings", async () => {
      const mockSettings = { runTests: true };
      vi.mocked(buildModeService.getFullSettings).mockReturnValue(mockSettings as any);

      const res = await request(app).get("/build-mode/full-settings");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockSettings);
    });
  });

  describe("PUT /build-mode/full-settings", () => {
    it("should update full settings", async () => {
      const res = await request(app).put("/build-mode/full-settings").send({ runTests: true });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
    });
  });

  describe("GET /build-mode/stats", () => {
    it("should return stats", async () => {
      const mockStats = { totalBuilds: 10 };
      vi.mocked(buildModeService.getStats).mockReturnValue(mockStats as any);

      const res = await request(app).get("/build-mode/stats");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockStats);
    });
  });
});
