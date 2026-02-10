import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));
vi.mock("../../services/deployment.service", () => ({
  deploymentService: {
    getPlatforms: vi.fn(),
    getRecommendedPlatform: vi.fn(),
    getPlatform: vi.fn(),
    generatePackage: vi.fn(),
    getPackage: vi.fn(),
    getProjectPackages: vi.fn(),
    startDeployment: vi.fn(),
    getDeployment: vi.fn(),
    getProjectDeployments: vi.fn(),
    getStats: vi.fn(),
  },
}));

import { deploymentService } from "../../services/deployment.service";
import { registerDeploymentRoutes } from "../optimization/deployment.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  registerDeploymentRoutes(router);
  app.use(router);
  return app;
}

const validProjectInfo = {
  name: "test-project",
  framework: "react",
  hasBackend: false,
  hasDatabase: false,
  entryPoint: "src/index.tsx",
  buildCommand: "npm run build",
  outputDir: "dist",
};

describe("deployment routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("GET /deployment/platforms", () => {
    it("should return platforms list", async () => {
      const mockPlatforms = [{ id: "vercel", name: "Vercel" }];
      vi.mocked(deploymentService.getPlatforms).mockReturnValue(mockPlatforms as any);

      const res = await request(app).get("/deployment/platforms");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockPlatforms);
    });
  });

  describe("POST /deployment/recommend", () => {
    it("should recommend a platform", async () => {
      vi.mocked(deploymentService.getRecommendedPlatform).mockReturnValue("vercel" as any);
      vi.mocked(deploymentService.getPlatform).mockReturnValue({ id: "vercel" } as any);

      const res = await request(app).post("/deployment/recommend").send(validProjectInfo);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("recommended", "vercel");
      expect(res.body).toHaveProperty("platform");
    });

    it("should return 400 for invalid project info", async () => {
      const res = await request(app).post("/deployment/recommend").send({ name: "" });
      expect(res.status).toBe(400);
    });
  });

  describe("POST /deployment/package", () => {
    it("should generate deployment package", async () => {
      const mockPkg = { id: "pkg-1", files: [] };
      vi.mocked(deploymentService.generatePackage).mockReturnValue(mockPkg as any);

      const res = await request(app).post("/deployment/package").send({
        projectId: 1,
        platform: "vercel",
        projectInfo: validProjectInfo,
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockPkg);
    });

    it("should return 400 for invalid projectId", async () => {
      const res = await request(app).post("/deployment/package").send({
        projectId: -1,
        platform: "vercel",
        projectInfo: validProjectInfo,
      });
      expect(res.status).toBe(400);
    });
  });

  describe("GET /deployment/packages/:packageId", () => {
    it("should return package by id", async () => {
      const mockPkg = { id: "pkg-1" };
      vi.mocked(deploymentService.getPackage).mockReturnValue(mockPkg as any);

      const res = await request(app).get("/deployment/packages/pkg-1");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockPkg);
    });

    it("should return 404 when package not found", async () => {
      vi.mocked(deploymentService.getPackage).mockReturnValue(null as any);

      const res = await request(app).get("/deployment/packages/nonexistent");
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: "Package not found" });
    });
  });

  describe("GET /deployment/projects/:projectId/packages", () => {
    it("should return project packages", async () => {
      const mockPackages = [{ id: "pkg-1" }];
      vi.mocked(deploymentService.getProjectPackages).mockReturnValue(mockPackages as any);

      const res = await request(app).get("/deployment/projects/1/packages");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockPackages);
    });
  });

  describe("POST /deployment/deploy", () => {
    it("should start deployment", async () => {
      const mockDeployment = { id: "dep-1", status: "pending" };
      vi.mocked(deploymentService.startDeployment).mockReturnValue(mockDeployment as any);

      const res = await request(app).post("/deployment/deploy").send({
        projectId: 1,
        platform: "vercel",
        packageId: "pkg-1",
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockDeployment);
    });

    it("should return 400 for invalid request", async () => {
      const res = await request(app).post("/deployment/deploy").send({
        projectId: 1,
        platform: "invalid-platform",
        packageId: "pkg-1",
      });
      expect(res.status).toBe(400);
    });
  });

  describe("GET /deployment/deployments/:deploymentId", () => {
    it("should return deployment by id", async () => {
      const mockDeployment = { id: "dep-1" };
      vi.mocked(deploymentService.getDeployment).mockReturnValue(mockDeployment as any);

      const res = await request(app).get("/deployment/deployments/dep-1");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockDeployment);
    });

    it("should return 404 when deployment not found", async () => {
      vi.mocked(deploymentService.getDeployment).mockReturnValue(null as any);

      const res = await request(app).get("/deployment/deployments/nonexistent");
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: "Deployment not found" });
    });
  });

  describe("GET /deployment/projects/:projectId/deployments", () => {
    it("should return project deployments", async () => {
      const mockDeployments = [{ id: "dep-1" }];
      vi.mocked(deploymentService.getProjectDeployments).mockReturnValue(mockDeployments as any);

      const res = await request(app).get("/deployment/projects/1/deployments");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockDeployments);
    });
  });

  describe("GET /deployment/stats", () => {
    it("should return deployment stats", async () => {
      const mockStats = { total: 10 };
      vi.mocked(deploymentService.getStats).mockReturnValue(mockStats as any);

      const res = await request(app).get("/deployment/stats");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockStats);
    });
  });
});
