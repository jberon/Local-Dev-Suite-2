import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));

import { buildModeService } from "../build-mode.service";

describe("BuildModeService", () => {
  const service = buildModeService;

  beforeEach(() => {
    service.setMode("full");
  });

  it("should default to full mode", () => {
    expect(service.getMode()).toBe("full");
  });

  it("should set global mode", () => {
    service.setMode("fast");
    expect(service.getMode()).toBe("fast");
  });

  it("should set project-specific mode", () => {
    service.setMode("fast", "proj-1");
    expect(service.getMode("proj-1")).toBe("fast");
    expect(service.getMode()).toBe("full");
  });

  it("should return full config by default", () => {
    const config = service.getConfig();
    expect(config.mode).toBe("full");
    expect(config.maxTokens).toBe(8192);
    expect(config.enabledServices.length).toBeGreaterThan(0);
  });

  it("should return fast config when mode is fast", () => {
    service.setMode("fast");
    const config = service.getConfig();
    expect(config.mode).toBe("fast");
    expect(config.maxTokens).toBe(2048);
  });

  it("should return fast settings", () => {
    const settings = service.getFastSettings();
    expect(settings.maxTokens).toBe(2048);
    expect(settings.skipServices).toContain("auto-documentation");
  });

  it("should update fast settings", () => {
    service.setFastSettings({ maxTokens: 4096 });
    const settings = service.getFastSettings();
    expect(settings.maxTokens).toBe(4096);
  });

  it("should return full settings", () => {
    const settings = service.getFullSettings();
    expect(settings.maxTokens).toBe(8192);
    expect(settings.generateTests).toBe(true);
  });

  it("should update full settings", () => {
    service.setFullSettings({ generateDocs: false });
    const settings = service.getFullSettings();
    expect(settings.generateDocs).toBe(false);
  });

  it("should skip services in fast mode", () => {
    service.setMode("fast", "proj-1");
    expect(service.shouldSkipService("auto-documentation", "proj-1")).toBe(true);
  });

  it("should not skip any service in full mode", () => {
    expect(service.shouldSkipService("auto-documentation")).toBe(false);
  });

  it("should return prompt modifiers for fast mode", () => {
    service.setMode("fast");
    const mods = service.getPromptModifiers();
    expect(mods.prefix).toContain("quick");
    expect(mods.constraints.length).toBeGreaterThan(0);
  });

  it("should return prompt modifiers for full mode", () => {
    const mods = service.getPromptModifiers();
    expect(mods.prefix).toContain("comprehensive");
  });

  it("should auto-detect fast mode for small prompts", () => {
    expect(service.autoDetectMode("fix the typo")).toBe("fast");
    expect(service.autoDetectMode("just remove the border")).toBe("fast");
  });

  it("should auto-detect full mode for complex prompts", () => {
    expect(service.autoDetectMode("build a complete application with authentication")).toBe("full");
    expect(service.autoDetectMode("create a new feature for the dashboard")).toBe("full");
  });

  it("should track mode history", () => {
    service.setMode("fast", "proj-1", "quick fix");
    service.setMode("full", "proj-2");
    const history = service.getModeHistory();
    expect(history.length).toBeGreaterThanOrEqual(2);
  });

  it("should filter mode history by project", () => {
    service.setMode("fast", "proj-filter");
    const history = service.getModeHistory("proj-filter");
    expect(history.every(h => h.projectId === "proj-filter")).toBe(true);
  });

  it("should return stats", () => {
    const stats = service.getStats();
    expect(stats.currentMode).toBeDefined();
    expect(stats).toHaveProperty("projectCount");
    expect(stats).toHaveProperty("fastModeUsage");
    expect(stats).toHaveProperty("fullModeUsage");
  });
});
