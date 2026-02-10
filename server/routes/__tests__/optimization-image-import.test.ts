import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../services/image-import.service", () => ({
  imageImportService: {
    createImport: vi.fn(),
    generateAnalysisPrompt: vi.fn(),
    setAnalysisResult: vi.fn(),
    generateCodePrompt: vi.fn(),
    getImport: vi.fn(),
    getProjectImports: vi.fn(),
  },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));

import { imageImportService } from "../../services/image-import.service";
import imageImportRouter from "../optimization/image-import.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(imageImportRouter);
  return app;
}

describe("image-import routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("POST /create", () => {
    it("should create an import record", async () => {
      const mockRecord = { id: "imp-1", projectId: "p1", status: "pending" };
      vi.mocked(imageImportService.createImport).mockReturnValue(mockRecord as any);

      const res = await request(app).post("/create").send({
        projectId: "p1",
        sourceType: "upload",
        fileName: "test.png",
        imageData: "base64data",
      });
      expect(res.status).toBe(201);
      expect(res.body).toEqual(mockRecord);
      expect(imageImportService.createImport).toHaveBeenCalledWith("p1", "upload", "test.png", "base64data");
    });
  });

  describe("POST /:importId/analyze", () => {
    it("should return analysis prompt", async () => {
      vi.mocked(imageImportService.generateAnalysisPrompt).mockReturnValue("Analyze this image");

      const res = await request(app).post("/imp-1/analyze");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ prompt: "Analyze this image" });
    });

    it("should return 404 when import not found", async () => {
      vi.mocked(imageImportService.generateAnalysisPrompt).mockReturnValue(null as any);

      const res = await request(app).post("/imp-999/analyze");
      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Import not found");
    });
  });

  describe("POST /:importId/result", () => {
    it("should set analysis result", async () => {
      vi.mocked(imageImportService.setAnalysisResult).mockReturnValue(true);

      const res = await request(app).post("/imp-1/result").send({ elements: [{ type: "button" }] });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
    });
  });

  describe("POST /:importId/generate-prompt", () => {
    it("should return code prompt", async () => {
      vi.mocked(imageImportService.generateCodePrompt).mockReturnValue("Generate code");

      const res = await request(app).post("/imp-1/generate-prompt");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ prompt: "Generate code" });
    });

    it("should return 404 when not found or not analyzed", async () => {
      vi.mocked(imageImportService.generateCodePrompt).mockReturnValue(null as any);

      const res = await request(app).post("/imp-999/generate-prompt");
      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Import not found or not analyzed");
    });
  });

  describe("GET /:importId", () => {
    it("should return import record", async () => {
      const mockRecord = { id: "imp-1", projectId: "p1" };
      vi.mocked(imageImportService.getImport).mockReturnValue(mockRecord as any);

      const res = await request(app).get("/imp-1");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockRecord);
    });

    it("should return 404 when not found", async () => {
      vi.mocked(imageImportService.getImport).mockReturnValue(null as any);

      const res = await request(app).get("/imp-999");
      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Import not found");
    });
  });

  describe("GET /projects/:projectId", () => {
    it("should return project imports", async () => {
      const mockImports = [{ id: "imp-1" }, { id: "imp-2" }];
      vi.mocked(imageImportService.getProjectImports).mockReturnValue(mockImports as any);

      const res = await request(app).get("/projects/p1");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockImports);
    });
  });
});
