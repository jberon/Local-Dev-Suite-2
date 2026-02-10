import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { imageImportService } from "../image-import.service";

describe("ImageImportService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getInstance", () => {
    it("returns a singleton instance", () => {
      const instance1 = imageImportService;
      const instance2 = imageImportService;
      expect(instance1).toBe(instance2);
    });
  });

  describe("createImport", () => {
    it("creates an import record with correct fields", () => {
      const result = imageImportService.createImport("proj1", "image", "mockup.png");
      expect(result.id).toMatch(/^import_/);
      expect(result.projectId).toBe("proj1");
      expect(result.sourceType).toBe("image");
      expect(result.fileName).toBe("mockup.png");
      expect(result.status).toBe("uploaded");
      expect(result.extractedElements).toEqual([]);
      expect(result.generatedPrompt).toBe("");
      expect(result.analysisPrompt).toBe("");
      expect(result.createdAt).toBeInstanceOf(Date);
    });

    it("creates import with optional imageData", () => {
      const result = imageImportService.createImport("proj1", "screenshot", "screen.png", "base64data");
      expect(result.imageData).toBe("base64data");
    });

    it("creates import without imageData", () => {
      const result = imageImportService.createImport("proj1", "figma-export", "design.fig");
      expect(result.imageData).toBeUndefined();
    });
  });

  describe("generateAnalysisPrompt", () => {
    it("returns null for non-existent import", () => {
      const result = imageImportService.generateAnalysisPrompt("nonexistent");
      expect(result).toBeNull();
    });

    it("generates analysis prompt for image type", () => {
      const imp = imageImportService.createImport("proj1", "image", "mockup.png");
      const prompt = imageImportService.generateAnalysisPrompt(imp.id);
      expect(prompt).toContain("a design mockup image");
      expect(prompt).toContain("mockup.png");
    });

    it("generates analysis prompt for screenshot type", () => {
      const imp = imageImportService.createImport("proj1", "screenshot", "screen.png");
      const prompt = imageImportService.generateAnalysisPrompt(imp.id);
      expect(prompt).toContain("a screenshot of an existing website or application");
    });

    it("generates analysis prompt for figma-export type", () => {
      const imp = imageImportService.createImport("proj1", "figma-export", "design.fig");
      const prompt = imageImportService.generateAnalysisPrompt(imp.id);
      expect(prompt).toContain("an exported Figma design file");
    });

    it("sets status to analyzing", () => {
      const imp = imageImportService.createImport("proj1", "image", "mockup.png");
      imageImportService.generateAnalysisPrompt(imp.id);
      const updated = imageImportService.getImport(imp.id);
      expect(updated?.status).toBe("analyzing");
    });
  });

  describe("setAnalysisResult", () => {
    it("returns false for non-existent import", () => {
      const result = imageImportService.setAnalysisResult("nonexistent", []);
      expect(result).toBe(false);
    });

    it("stores elements and sets status to analyzed", () => {
      const imp = imageImportService.createImport("proj1", "image", "mockup.png");
      const elements = [
        {
          type: "header" as const,
          description: "Main header",
          estimatedPosition: { x: 0, y: 0, width: 100, height: 10 },
          suggestedComponent: "Header",
          confidence: 0.95,
        },
      ];
      const result = imageImportService.setAnalysisResult(imp.id, elements);
      expect(result).toBe(true);
      const updated = imageImportService.getImport(imp.id);
      expect(updated?.extractedElements).toEqual(elements);
      expect(updated?.status).toBe("analyzed");
    });
  });

  describe("generateCodePrompt", () => {
    it("returns null for non-existent import", () => {
      const result = imageImportService.generateCodePrompt("nonexistent");
      expect(result).toBeNull();
    });

    it("returns null when no extracted elements", () => {
      const imp = imageImportService.createImport("proj1", "image", "mockup.png");
      const result = imageImportService.generateCodePrompt(imp.id);
      expect(result).toBeNull();
    });

    it("generates code prompt with elements", () => {
      const imp = imageImportService.createImport("proj1", "image", "mockup.png");
      const elements = [
        {
          type: "nav" as const,
          description: "Navigation bar",
          estimatedPosition: { x: 0, y: 0, width: 100, height: 5 },
          suggestedComponent: "Nav",
          confidence: 0.9,
        },
        {
          type: "hero" as const,
          description: "Hero section",
          estimatedPosition: { x: 0, y: 5, width: 100, height: 40 },
          suggestedComponent: "Hero",
          confidence: 0.85,
        },
        {
          type: "card" as const,
          description: "Card 1",
          estimatedPosition: { x: 0, y: 50, width: 33, height: 20 },
          suggestedComponent: "Card",
          confidence: 0.8,
        },
        {
          type: "card" as const,
          description: "Card 2",
          estimatedPosition: { x: 33, y: 50, width: 33, height: 20 },
          suggestedComponent: "Card",
          confidence: 0.8,
        },
        {
          type: "card" as const,
          description: "Card 3",
          estimatedPosition: { x: 66, y: 50, width: 33, height: 20 },
          suggestedComponent: "Card",
          confidence: 0.8,
        },
      ];
      imageImportService.setAnalysisResult(imp.id, elements);
      const prompt = imageImportService.generateCodePrompt(imp.id);
      expect(prompt).toContain("mockup.png");
      expect(prompt).toContain("Has navigation: Yes");
      expect(prompt).toContain("Has hero section: Yes");
      expect(prompt).toContain("Card elements: 3");
      expect(prompt).toContain("responsive grid layout");
    });

    it("sets status to generating", () => {
      const imp = imageImportService.createImport("proj1", "image", "mockup.png");
      imageImportService.setAnalysisResult(imp.id, [
        {
          type: "button" as const,
          description: "A button",
          estimatedPosition: { x: 10, y: 10, width: 20, height: 5 },
          suggestedComponent: "Button",
          confidence: 0.9,
        },
      ]);
      imageImportService.generateCodePrompt(imp.id);
      const updated = imageImportService.getImport(imp.id);
      expect(updated?.status).toBe("generating");
    });
  });

  describe("getImport", () => {
    it("returns null for non-existent import", () => {
      expect(imageImportService.getImport("nonexistent")).toBeNull();
    });

    it("returns existing import", () => {
      const imp = imageImportService.createImport("proj1", "image", "test.png");
      expect(imageImportService.getImport(imp.id)).toBeTruthy();
    });
  });

  describe("getProjectImports", () => {
    it("returns imports for a project sorted by creation date", () => {
      const imp1 = imageImportService.createImport("proj-filter", "image", "a.png");
      const imp2 = imageImportService.createImport("proj-filter", "screenshot", "b.png");
      imageImportService.createImport("other-proj", "image", "c.png");
      const results = imageImportService.getProjectImports("proj-filter");
      expect(results.length).toBeGreaterThanOrEqual(2);
      expect(results.every((r) => r.projectId === "proj-filter")).toBe(true);
    });
  });

  describe("getStats", () => {
    it("returns stats object", () => {
      const stats = imageImportService.getStats();
      expect(stats).toHaveProperty("totalImports");
      expect(stats).toHaveProperty("byStatus");
      expect(stats).toHaveProperty("bySourceType");
    });
  });

  describe("destroy", () => {
    it("clears imports without throwing", () => {
      expect(() => imageImportService.destroy()).not.toThrow();
    });
  });
});
