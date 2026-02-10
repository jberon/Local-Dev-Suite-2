import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../services/auto-documentation.service", () => ({
  autoDocumentationService: {
    generateDocumentation: vi.fn(),
    generateQuickReadme: vi.fn(),
  },
}));
vi.mock("../../services/proactive-refactoring.service", () => ({
  proactiveRefactoringService: {
    analyzeForRefactoring: vi.fn(),
    getThresholds: vi.fn(),
    setThresholds: vi.fn(),
  },
}));

import { autoDocumentationService } from "../../services/auto-documentation.service";
import { proactiveRefactoringService } from "../../services/proactive-refactoring.service";
import { registerDocumentationRoutes } from "../optimization/documentation.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  registerDocumentationRoutes(router);
  app.use(router);
  return app;
}

describe("documentation routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("POST /documentation/generate", () => {
    it("should generate documentation", async () => {
      const mockResult = { docs: "generated docs" };
      vi.mocked(autoDocumentationService.generateDocumentation).mockResolvedValue(mockResult as any);

      const res = await request(app).post("/documentation/generate").send({
        files: [{ path: "index.ts", content: "code" }],
        projectName: "TestProject",
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });

    it("should return 400 for missing files", async () => {
      const res = await request(app).post("/documentation/generate").send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid request");
    });
  });

  describe("POST /documentation/quick-readme", () => {
    it("should generate quick readme", async () => {
      vi.mocked(autoDocumentationService.generateQuickReadme).mockReturnValue("# README");

      const res = await request(app).post("/documentation/quick-readme").send({
        projectName: "My Project",
        description: "A cool project",
        features: ["feature1"],
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ readme: "# README" });
    });

    it("should use defaults when optional fields missing", async () => {
      vi.mocked(autoDocumentationService.generateQuickReadme).mockReturnValue("# README");

      const res = await request(app).post("/documentation/quick-readme").send({});
      expect(res.status).toBe(200);
      expect(autoDocumentationService.generateQuickReadme).toHaveBeenCalledWith(
        "Project",
        "A generated project",
        []
      );
    });
  });

  describe("POST /refactoring/analyze", () => {
    it("should analyze for refactoring", async () => {
      const mockResult = { suggestions: [] };
      vi.mocked(proactiveRefactoringService.analyzeForRefactoring).mockReturnValue(mockResult as any);

      const res = await request(app).post("/refactoring/analyze").send({ files: [] });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });

    it("should return 400 for missing files", async () => {
      const res = await request(app).post("/refactoring/analyze").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /refactoring/thresholds", () => {
    it("should return thresholds", async () => {
      const mockThresholds = { maxComplexity: 10 };
      vi.mocked(proactiveRefactoringService.getThresholds).mockReturnValue(mockThresholds as any);

      const res = await request(app).get("/refactoring/thresholds");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockThresholds);
    });
  });

  describe("PUT /refactoring/thresholds", () => {
    it("should update thresholds", async () => {
      const res = await request(app).put("/refactoring/thresholds").send({ maxComplexity: 15 });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
      expect(proactiveRefactoringService.setThresholds).toHaveBeenCalledWith({ maxComplexity: 15 });
    });
  });
});
