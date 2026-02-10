import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../services/design-mode.service", () => ({
  designModeService: {
    getStats: vi.fn(),
    setEnabled: vi.fn(),
    getColorSchemes: vi.fn(),
    getTemplates: vi.fn(),
    getTemplate: vi.fn(),
    inferDesignFromPrompt: vi.fn(),
    createMockup: vi.fn(),
    getMockup: vi.fn(),
    getProjectMockups: vi.fn(),
    addComponent: vi.fn(),
    updateLayout: vi.fn(),
    updateColorScheme: vi.fn(),
    approveMockup: vi.fn(),
    generateCodeFromMockup: vi.fn(),
    getDesignKeywords: vi.fn(),
    getDesignKeyword: vi.fn(),
    detectKeywordsInPrompt: vi.fn(),
    enhancePromptWithKeywords: vi.fn(),
    getKeywordCSSProperties: vi.fn(),
    getKeywordTailwindClasses: vi.fn(),
  },
}));

import { designModeService } from "../../services/design-mode.service";
import { registerDesignModeRoutes } from "../optimization/design-mode.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  registerDesignModeRoutes(router);
  app.use(router);
  return app;
}

describe("design-mode routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("GET /design-mode", () => {
    it("should return stats", async () => {
      const mockStats = { enabled: true, mockupCount: 3 };
      vi.mocked(designModeService.getStats).mockReturnValue(mockStats as any);

      const res = await request(app).get("/design-mode");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockStats);
    });
  });

  describe("PUT /design-mode", () => {
    it("should toggle design mode", async () => {
      const res = await request(app).put("/design-mode").send({ enabled: true });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true, enabled: true });
      expect(designModeService.setEnabled).toHaveBeenCalledWith(true);
    });

    it("should return 400 for missing enabled field", async () => {
      const res = await request(app).put("/design-mode").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /design-mode/color-schemes", () => {
    it("should return color schemes", async () => {
      const mockSchemes = [{ id: "dark", name: "Dark" }];
      vi.mocked(designModeService.getColorSchemes).mockReturnValue(mockSchemes as any);

      const res = await request(app).get("/design-mode/color-schemes");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockSchemes);
    });
  });

  describe("GET /design-mode/templates", () => {
    it("should return templates", async () => {
      const mockTemplates = [{ id: "t1", name: "Landing" }];
      vi.mocked(designModeService.getTemplates).mockReturnValue(mockTemplates as any);

      const res = await request(app).get("/design-mode/templates");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockTemplates);
    });

    it("should pass category filter", async () => {
      vi.mocked(designModeService.getTemplates).mockReturnValue([]);

      await request(app).get("/design-mode/templates?category=landing");
      expect(designModeService.getTemplates).toHaveBeenCalledWith("landing");
    });
  });

  describe("GET /design-mode/templates/:templateId", () => {
    it("should return template by id", async () => {
      const mockTemplate = { id: "t1", name: "Landing" };
      vi.mocked(designModeService.getTemplate).mockReturnValue(mockTemplate as any);

      const res = await request(app).get("/design-mode/templates/t1");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockTemplate);
    });

    it("should return error when template not found", async () => {
      vi.mocked(designModeService.getTemplate).mockReturnValue(null as any);

      const res = await request(app).get("/design-mode/templates/nonexistent");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ error: "Template not found" });
    });
  });

  describe("POST /design-mode/infer", () => {
    it("should infer design from prompt", async () => {
      const mockResult = { style: "modern" };
      vi.mocked(designModeService.inferDesignFromPrompt).mockReturnValue(mockResult as any);

      const res = await request(app).post("/design-mode/infer").send({ prompt: "modern dashboard" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });

    it("should return 400 for missing prompt", async () => {
      const res = await request(app).post("/design-mode/infer").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("POST /design-mode/mockups", () => {
    it("should create a mockup", async () => {
      const mockMockup = { id: "m1", name: "Test" };
      vi.mocked(designModeService.createMockup).mockReturnValue(mockMockup as any);

      const res = await request(app).post("/design-mode/mockups").send({
        projectId: "proj-1",
        name: "Test",
      });
      expect(res.status).toBe(201);
      expect(res.body).toEqual(mockMockup);
    });

    it("should return 400 for missing required fields", async () => {
      const res = await request(app).post("/design-mode/mockups").send({ projectId: "proj-1" });
      expect(res.status).toBe(400);
    });
  });

  describe("GET /design-mode/mockups/:mockupId", () => {
    it("should return mockup by id", async () => {
      const mockMockup = { id: "m1" };
      vi.mocked(designModeService.getMockup).mockReturnValue(mockMockup as any);

      const res = await request(app).get("/design-mode/mockups/m1");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockMockup);
    });
  });

  describe("GET /design-mode/projects/:projectId/mockups", () => {
    it("should return project mockups", async () => {
      const mockMockups = [{ id: "m1" }];
      vi.mocked(designModeService.getProjectMockups).mockReturnValue(mockMockups as any);

      const res = await request(app).get("/design-mode/projects/proj-1/mockups");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockMockups);
    });
  });

  describe("POST /design-mode/mockups/:mockupId/components", () => {
    it("should add a component", async () => {
      const mockComponent = { id: "c1", type: "button" };
      vi.mocked(designModeService.addComponent).mockReturnValue(mockComponent as any);

      const res = await request(app).post("/design-mode/mockups/m1/components").send({ type: "button" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockComponent);
    });
  });

  describe("PUT /design-mode/mockups/:mockupId/layout", () => {
    it("should update layout", async () => {
      vi.mocked(designModeService.updateLayout).mockReturnValue(true);

      const res = await request(app).put("/design-mode/mockups/m1/layout").send({ grid: true });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
    });
  });

  describe("PUT /design-mode/mockups/:mockupId/colors", () => {
    it("should update color scheme", async () => {
      vi.mocked(designModeService.updateColorScheme).mockReturnValue(true);

      const res = await request(app).put("/design-mode/mockups/m1/colors").send({ primary: "#000" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
    });
  });

  describe("POST /design-mode/mockups/:mockupId/approve", () => {
    it("should approve mockup", async () => {
      vi.mocked(designModeService.approveMockup).mockReturnValue(true);

      const res = await request(app).post("/design-mode/mockups/m1/approve");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
    });
  });

  describe("POST /design-mode/mockups/:mockupId/generate", () => {
    it("should generate code from mockup", async () => {
      vi.mocked(designModeService.generateCodeFromMockup).mockReturnValue("<div>Hello</div>");

      const res = await request(app).post("/design-mode/mockups/m1/generate");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ code: "<div>Hello</div>" });
    });

    it("should return null when no code generated", async () => {
      vi.mocked(designModeService.generateCodeFromMockup).mockReturnValue(null as any);

      const res = await request(app).post("/design-mode/mockups/m1/generate");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ code: null });
    });
  });

  describe("GET /design-mode/keywords", () => {
    it("should return keywords", async () => {
      const mockKeywords = ["modern", "minimal"];
      vi.mocked(designModeService.getDesignKeywords).mockReturnValue(mockKeywords as any);

      const res = await request(app).get("/design-mode/keywords");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockKeywords);
    });
  });

  describe("GET /design-mode/keywords/:keyword", () => {
    it("should return keyword details", async () => {
      const mockKeyword = { name: "modern", description: "Modern style" };
      vi.mocked(designModeService.getDesignKeyword).mockReturnValue(mockKeyword as any);

      const res = await request(app).get("/design-mode/keywords/modern");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockKeyword);
    });

    it("should return 404 for unknown keyword", async () => {
      vi.mocked(designModeService.getDesignKeyword).mockReturnValue(null as any);

      const res = await request(app).get("/design-mode/keywords/unknown");
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: "Keyword not found" });
    });
  });

  describe("POST /design-mode/detect-keywords", () => {
    it("should detect keywords in prompt", async () => {
      vi.mocked(designModeService.detectKeywordsInPrompt).mockReturnValue(["modern"] as any);
      vi.mocked(designModeService.getDesignKeyword).mockReturnValue({ name: "modern" } as any);

      const res = await request(app).post("/design-mode/detect-keywords").send({ prompt: "modern ui" });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("keywords");
      expect(res.body).toHaveProperty("definitions");
    });
  });

  describe("POST /design-mode/enhance-prompt", () => {
    it("should enhance prompt with keywords", async () => {
      vi.mocked(designModeService.enhancePromptWithKeywords).mockReturnValue("enhanced prompt");
      vi.mocked(designModeService.detectKeywordsInPrompt).mockReturnValue(["modern"] as any);

      const res = await request(app).post("/design-mode/enhance-prompt").send({ prompt: "build ui" });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("enhanced");
      expect(res.body).toHaveProperty("detectedKeywords");
    });
  });

  describe("POST /design-mode/keyword-styles", () => {
    it("should return keyword styles", async () => {
      vi.mocked(designModeService.getKeywordCSSProperties).mockReturnValue({ color: "blue" } as any);
      vi.mocked(designModeService.getKeywordTailwindClasses).mockReturnValue("text-blue-500" as any);

      const res = await request(app).post("/design-mode/keyword-styles").send({ keywords: ["modern"] });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("cssProperties");
      expect(res.body).toHaveProperty("tailwindClasses");
    });

    it("should return 400 for missing keywords", async () => {
      const res = await request(app).post("/design-mode/keyword-styles").send({});
      expect(res.status).toBe(400);
    });
  });
});
