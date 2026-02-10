import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { smartTemplatesService } from "../smart-templates.service";

describe("SmartTemplatesService", () => {
  beforeEach(() => {
    smartTemplatesService.destroy();
    (smartTemplatesService as any).initializeBuiltInTemplates();
  });

  describe("built-in templates", () => {
    it("has templates loaded after initialization", () => {
      const popular = smartTemplatesService.getPopularTemplates(20);
      expect(popular.length).toBeGreaterThanOrEqual(4);
    });

    it("includes React Component template", () => {
      const results = smartTemplatesService.findTemplates("React Component");
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].name).toBe("React Component");
    });

    it("includes CRUD Feature template", () => {
      const results = smartTemplatesService.findTemplates("CRUD");
      expect(results.length).toBeGreaterThan(0);
    });
  });

  describe("addTemplate", () => {
    it("adds a custom template", () => {
      const template = smartTemplatesService.addTemplate({
        name: "Custom Widget",
        category: "component",
        description: "A custom widget",
        files: [{ path: "widget.tsx", content: "export default function Widget() {}", required: true }],
        variables: [],
        tags: ["custom"],
      });
      expect(template.id).toBeTruthy();
      expect(template.usageCount).toBe(0);
      expect(template.createdAt).toBeGreaterThan(0);
    });

    it("template is findable after adding", () => {
      smartTemplatesService.addTemplate({
        name: "My Special",
        category: "feature",
        description: "Special feature template",
        files: [],
        variables: [],
        tags: ["special"],
      });
      const results = smartTemplatesService.findTemplates("special");
      expect(results.length).toBeGreaterThan(0);
    });
  });

  describe("findTemplates", () => {
    it("finds by name", () => {
      const results = smartTemplatesService.findTemplates("Form");
      expect(results.some(t => t.name.includes("Form"))).toBe(true);
    });

    it("finds by tag", () => {
      const results = smartTemplatesService.findTemplates("typescript");
      expect(results.length).toBeGreaterThan(0);
    });

    it("finds by description", () => {
      const results = smartTemplatesService.findTemplates("validation");
      expect(results.length).toBeGreaterThan(0);
    });

    it("filters by category", () => {
      const results = smartTemplatesService.findTemplates("", "crud" as any);
      expect(results.every(t => t.category === "crud")).toBe(true);
    });

    it("returns empty for no match", () => {
      const results = smartTemplatesService.findTemplates("zzzznonexistent");
      expect(results).toEqual([]);
    });

    it("sorts by usage count", () => {
      const t1 = smartTemplatesService.addTemplate({
        name: "LowUse",
        category: "component",
        description: "low",
        files: [],
        variables: [],
        tags: ["sorttest"],
      });
      const t2 = smartTemplatesService.addTemplate({
        name: "HighUse",
        category: "component",
        description: "high",
        files: [],
        variables: [],
        tags: ["sorttest"],
      });
      smartTemplatesService.generateFromTemplate(t2.id, {});
      smartTemplatesService.generateFromTemplate(t2.id, {});
      const results = smartTemplatesService.findTemplates("sorttest");
      expect(results[0].name).toBe("HighUse");
    });
  });

  describe("getByCategory", () => {
    it("returns templates of a category", () => {
      const results = smartTemplatesService.getByCategory("component");
      expect(results.length).toBeGreaterThan(0);
      expect(results.every(t => t.category === "component")).toBe(true);
    });

    it("returns empty for unused category", () => {
      const results = smartTemplatesService.getByCategory("layout");
      expect(results).toEqual([]);
    });
  });

  describe("getPopularTemplates", () => {
    it("respects the limit parameter", () => {
      const results = smartTemplatesService.getPopularTemplates(2);
      expect(results.length).toBeLessThanOrEqual(2);
    });

    it("sorts by usage count descending", () => {
      const templates = smartTemplatesService.getPopularTemplates(10);
      const t = templates[0];
      smartTemplatesService.generateFromTemplate(t.id, {});
      const refreshed = smartTemplatesService.getPopularTemplates(10);
      expect(refreshed[0].usageCount).toBeGreaterThanOrEqual(refreshed[refreshed.length - 1].usageCount);
    });
  });

  describe("generateFromTemplate", () => {
    it("returns empty files for unknown template", () => {
      const result = smartTemplatesService.generateFromTemplate("unknown-id", {});
      expect(result.files).toEqual([]);
      expect(result.instructions).toContain("Template not found");
    });

    it("replaces variables in file paths and content", () => {
      const templates = smartTemplatesService.findTemplates("React Component");
      const template = templates[0];
      const result = smartTemplatesService.generateFromTemplate(template.id, {
        ComponentName: "MyButton",
      });
      expect(result.files.length).toBeGreaterThan(0);
      expect(result.files[0].path).toContain("MyButton");
      expect(result.files[0].content).toContain("MyButton");
      expect(result.files[0].content).not.toContain("{{ComponentName}}");
    });

    it("increments usage count", () => {
      const templates = smartTemplatesService.findTemplates("React Component");
      const template = templates[0];
      const before = template.usageCount;
      smartTemplatesService.generateFromTemplate(template.id, { ComponentName: "Test" });
      expect(template.usageCount).toBe(before + 1);
    });

    it("applies arrow function conversion when analysis says so", () => {
      const template = smartTemplatesService.addTemplate({
        name: "FuncTest",
        category: "component",
        description: "test",
        files: [{
          path: "comp.tsx",
          content: "export function MyComp() { return null; }",
          required: true,
        }],
        variables: [],
        tags: [],
      });

      smartTemplatesService.analyzeProject("proj1", [
        { path: "src/App.tsx", content: "const App = () => {}" },
        { path: "some-file.ts", content: "" },
      ]);

      const result = smartTemplatesService.generateFromTemplate(template.id, {}, "proj1");
      expect(result.files[0].content).toContain("=>");
    });
  });

  describe("analyzeProject", () => {
    it("detects react in stack", () => {
      const analysis = smartTemplatesService.analyzeProject("p1", [
        { path: "package.json", content: '{"dependencies":{"react":"18"}}' },
      ]);
      expect(analysis.detectedStack).toContain("react");
    });

    it("detects arrow component style", () => {
      const analysis = smartTemplatesService.analyzeProject("p1", [
        { path: "App.tsx", content: "const App = () => { return null; }" },
      ]);
      expect(analysis.conventions.componentStyle).toBe("arrow");
    });

    it("detects kebab file naming", () => {
      const analysis = smartTemplatesService.analyzeProject("p1", [
        { path: "my-component.tsx", content: "" },
      ]);
      expect(analysis.conventions.fileNaming).toBe("kebab");
    });

    it("detects test files", () => {
      const analysis = smartTemplatesService.analyzeProject("p1", [
        { path: "app.test.tsx", content: "" },
      ]);
      expect(analysis.conventions.testLocation).toBe("alongside");
    });
  });

  describe("deleteTemplate", () => {
    it("removes a template", () => {
      const template = smartTemplatesService.addTemplate({
        name: "ToDelete",
        category: "component",
        description: "Will be deleted",
        files: [],
        variables: [],
        tags: ["deleteme"],
      });
      const result = smartTemplatesService.deleteTemplate(template.id);
      expect(result).toBe(true);
      expect(smartTemplatesService.findTemplates("deleteme")).toEqual([]);
    });

    it("returns false for unknown template", () => {
      expect(smartTemplatesService.deleteTemplate("unknown")).toBe(false);
    });
  });

  describe("destroy", () => {
    it("clears all templates and analyses", () => {
      smartTemplatesService.destroy();
      expect(smartTemplatesService.getPopularTemplates(10)).toEqual([]);
    });
  });
});
