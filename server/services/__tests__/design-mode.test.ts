import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));

import { designModeService } from "../design-mode.service";

describe("DesignModeService", () => {
  const service = designModeService;

  it("should be enabled by default", () => {
    expect(service.isEnabled()).toBe(true);
  });

  it("should toggle enabled state", () => {
    service.setEnabled(false);
    expect(service.isEnabled()).toBe(false);
    service.setEnabled(true);
    expect(service.isEnabled()).toBe(true);
  });

  it("should set and get project style", () => {
    service.setProjectStyle("proj-1", "minimal");
    expect(service.getProjectStyle("proj-1")).toBe("minimal");
  });

  it("should return modern as default project style", () => {
    expect(service.getProjectStyle("unknown-proj")).toBe("modern");
  });

  it("should create a mockup", () => {
    const mockup = service.createMockup("proj-dm", "Landing", "A landing page");
    expect(mockup).toHaveProperty("id");
    expect(mockup.projectId).toBe("proj-dm");
    expect(mockup.name).toBe("Landing");
    expect(mockup.approved).toBe(false);
  });

  it("should create a mockup with template", () => {
    const mockup = service.createMockup("proj-dm", "Dashboard", "Admin dashboard", "corporate", "template_dashboard");
    expect(mockup.components.length).toBeGreaterThan(0);
  });

  it("should get a mockup by id", () => {
    const mockup = service.createMockup("proj-dm", "Test", "Test mockup");
    const retrieved = service.getMockup(mockup.id);
    expect(retrieved).not.toBeNull();
    expect(retrieved!.id).toBe(mockup.id);
  });

  it("should return null for unknown mockup id", () => {
    expect(service.getMockup("nonexistent")).toBeNull();
  });

  it("should get project mockups", () => {
    service.createMockup("proj-dm-multi", "M1", "First");
    service.createMockup("proj-dm-multi", "M2", "Second");
    const mockups = service.getProjectMockups("proj-dm-multi");
    expect(mockups.length).toBe(2);
  });

  it("should add component to mockup", () => {
    const mockup = service.createMockup("proj-dm", "CompTest", "Test");
    const comp = service.addComponent(mockup.id, {
      type: "button",
      name: "Submit",
      props: {},
      children: [],
      position: { x: 0, y: 0 },
      size: { width: "100px", height: "40px" },
    });
    expect(comp).not.toBeNull();
    expect(comp!.type).toBe("button");
  });

  it("should return null when adding component to nonexistent mockup", () => {
    const comp = service.addComponent("nonexistent", {
      type: "button",
      name: "Submit",
      props: {},
      children: [],
      position: { x: 0, y: 0 },
      size: { width: "100px", height: "40px" },
    });
    expect(comp).toBeNull();
  });

  it("should update layout", () => {
    const mockup = service.createMockup("proj-dm", "LayoutTest", "Test");
    const result = service.updateLayout(mockup.id, { maxWidth: "800px" });
    expect(result).toBe(true);
    const updated = service.getMockup(mockup.id)!;
    expect(updated.layout.maxWidth).toBe("800px");
  });

  it("should return false for updating layout of nonexistent mockup", () => {
    expect(service.updateLayout("nonexistent", { maxWidth: "800px" })).toBe(false);
  });

  it("should update color scheme", () => {
    const mockup = service.createMockup("proj-dm", "ColorTest", "Test");
    const result = service.updateColorScheme(mockup.id, { primary: "#FF0000" });
    expect(result).toBe(true);
    const updated = service.getMockup(mockup.id)!;
    expect(updated.colorScheme.primary).toBe("#FF0000");
  });

  it("should return false for updating color scheme of nonexistent mockup", () => {
    expect(service.updateColorScheme("nonexistent", { primary: "#FF0000" })).toBe(false);
  });

  it("should approve mockup", () => {
    const mockup = service.createMockup("proj-dm", "ApproveTest", "Test");
    expect(service.approveMockup(mockup.id)).toBe(true);
    expect(service.getMockup(mockup.id)!.approved).toBe(true);
  });

  it("should return false for approving nonexistent mockup", () => {
    expect(service.approveMockup("nonexistent")).toBe(false);
  });

  it("should generate code from mockup", () => {
    const mockup = service.createMockup("proj-dm", "LandingPage", "Test", "modern", "template_landing_modern");
    const code = service.generateCodeFromMockup(mockup.id);
    expect(code).not.toBeNull();
    expect(code).toContain("export default function");
  });

  it("should return null for generating code from nonexistent mockup", () => {
    expect(service.generateCodeFromMockup("nonexistent")).toBeNull();
  });

  it("should return templates", () => {
    const templates = service.getTemplates();
    expect(templates.length).toBeGreaterThan(0);
  });

  it("should filter templates by category", () => {
    const landing = service.getTemplates("landing");
    expect(landing.length).toBeGreaterThan(0);
    expect(landing.every(t => t.category === "landing")).toBe(true);
  });

  it("should get a specific template", () => {
    const template = service.getTemplate("template_dashboard");
    expect(template).not.toBeNull();
    expect(template!.category).toBe("dashboard");
  });

  it("should return null for unknown template", () => {
    expect(service.getTemplate("nonexistent")).toBeNull();
  });

  it("should return color schemes", () => {
    const schemes = service.getColorSchemes();
    expect(schemes).toHaveProperty("minimal");
    expect(schemes).toHaveProperty("modern");
    expect(schemes).toHaveProperty("playful");
    expect(schemes).toHaveProperty("corporate");
    expect(schemes).toHaveProperty("creative");
  });

  it("should infer design from prompt", () => {
    const result = service.inferDesignFromPrompt("a clean minimal dashboard");
    expect(result.suggestedStyle).toBe("minimal");
    expect(result.suggestedTemplate).toBe("template_dashboard");
  });

  it("should infer playful style", () => {
    const result = service.inferDesignFromPrompt("something fun and colorful");
    expect(result.suggestedStyle).toBe("playful");
  });

  it("should infer corporate style", () => {
    const result = service.inferDesignFromPrompt("professional business app");
    expect(result.suggestedStyle).toBe("corporate");
  });

  it("should detect design keywords in prompt", () => {
    const keywords = service.detectKeywordsInPrompt("I want a glassmorphism style with cyberpunk neon accents");
    expect(keywords).toContain("glassmorphism");
    expect(keywords).toContain("cyberpunk");
  });

  it("should return empty keywords for plain prompt", () => {
    const keywords = service.detectKeywordsInPrompt("build a todo app");
    expect(keywords.length).toBe(0);
  });

  it("should return design keywords list", () => {
    const keywords = service.getDesignKeywords();
    expect(keywords.length).toBeGreaterThan(0);
    expect(keywords[0]).toHaveProperty("id");
    expect(keywords[0]).toHaveProperty("cssProperties");
  });

  it("should get a specific design keyword", () => {
    const kw = service.getDesignKeyword("brutalism");
    expect(kw).not.toBeNull();
    expect(kw!.id).toBe("brutalism");
  });

  it("should return null for unknown design keyword", () => {
    expect(service.getDesignKeyword("unknown" as any)).toBeNull();
  });

  it("should enhance prompt with keywords", () => {
    const enhanced = service.enhancePromptWithKeywords("build a card", ["glassmorphism"]);
    expect(enhanced).toContain("Design Style Instructions");
  });

  it("should return original prompt when no keywords detected", () => {
    const prompt = "build a simple app";
    const result = service.enhancePromptWithKeywords(prompt);
    expect(result).toBe(prompt);
  });

  it("should return CSS properties for keywords", () => {
    const css = service.getKeywordCSSProperties(["glassmorphism"]);
    expect(css).toHaveProperty("backdropFilter");
  });

  it("should return tailwind classes for keywords", () => {
    const classes = service.getKeywordTailwindClasses(["brutalism"]);
    expect(classes.length).toBeGreaterThan(0);
  });

  it("should return stats", () => {
    const stats = service.getStats();
    expect(stats).toHaveProperty("enabled");
    expect(stats).toHaveProperty("totalMockups");
    expect(stats).toHaveProperty("totalTemplates");
    expect(stats.enabled).toBe(true);
    expect(stats.totalTemplates).toBeGreaterThan(0);
  });
});
