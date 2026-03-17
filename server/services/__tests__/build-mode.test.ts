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
    service.setMode("build");
  });

  it("should default to build mode", () => {
    expect(service.getMode()).toBe("build");
  });

  it("should set global mode", () => {
    service.setMode("quick-fix");
    expect(service.getMode()).toBe("quick-fix");
  });

  it("should set project-specific mode", () => {
    service.setMode("quick-fix", "proj-1");
    expect(service.getMode("proj-1")).toBe("quick-fix");
    expect(service.getMode()).toBe("build");
  });

  it("should return build config by default", () => {
    const config = service.getConfig();
    expect(config.mode).toBe("build");
    expect(config.maxTokens).toBe(8192);
  });

  it("should return quick-fix config", () => {
    service.setMode("quick-fix");
    const config = service.getConfig();
    expect(config.mode).toBe("quick-fix");
    expect(config.maxTokens).toBe(2048);
  });

  it("should return deep-build config", () => {
    service.setMode("deep-build");
    const config = service.getConfig();
    expect(config.mode).toBe("deep-build");
    expect(config.maxTokens).toBe(16384);
  });

  it("should return fast settings for backward compatibility", () => {
    const settings = service.getFastSettings();
    expect(settings.maxTokens).toBe(2048);
    expect(settings.skipServices).toContain("auto-documentation");
  });

  it("should return full settings for backward compatibility", () => {
    const settings = service.getFullSettings();
    expect(settings.maxTokens).toBe(8192);
    expect(settings.generateTests).toBe(true);
  });

  it("should skip services in quick-fix mode", () => {
    service.setMode("quick-fix", "proj-1");
    expect(service.shouldSkipService("auto-documentation", "proj-1")).toBe(true);
  });

  it("should not skip any service in build mode", () => {
    expect(service.shouldSkipService("auto-documentation")).toBe(false);
  });

  it("should not skip any service in deep-build mode", () => {
    service.setMode("deep-build");
    expect(service.shouldSkipService("auto-documentation")).toBe(false);
  });

  it("should return prompt modifiers for quick-fix mode", () => {
    service.setMode("quick-fix");
    const mods = service.getPromptModifiers();
    expect(mods.prefix).toContain("quick");
    expect(mods.constraints.length).toBeGreaterThan(0);
  });

  it("should return prompt modifiers for build mode", () => {
    const mods = service.getPromptModifiers();
    expect(mods.prefix).toContain("comprehensive");
  });

  it("should return prompt modifiers for deep-build mode", () => {
    service.setMode("deep-build");
    const mods = service.getPromptModifiers();
    expect(mods.prefix).toContain("multi-feature");
  });

  it("should auto-detect quick-fix mode for small prompts", () => {
    expect(service.autoDetectMode("fix the typo")).toBe("quick-fix");
    expect(service.autoDetectMode("just remove the border")).toBe("quick-fix");
  });

  it("should auto-detect build mode for medium prompts", () => {
    expect(service.autoDetectMode("create a new feature for the dashboard")).toBe("build");
  });

  it("should auto-detect deep-build mode for complex prompts", () => {
    expect(service.autoDetectMode("build a complete full application with authentication and dashboard")).toBe("deep-build");
  });

  it("should auto-detect mode from complexity score", () => {
    expect(service.autoDetectMode("anything", 2)).toBe("quick-fix");
    expect(service.autoDetectMode("anything", 5)).toBe("build");
    expect(service.autoDetectMode("anything", 9)).toBe("deep-build");
  });

  it("should return all profiles", () => {
    const profiles = service.getAllProfiles();
    expect(profiles.length).toBe(3);
    expect(profiles.map(p => p.mode)).toEqual(["quick-fix", "build", "deep-build"]);
  });

  it("should return profile for specific mode", () => {
    const profile = service.getProfileForMode("deep-build");
    expect(profile.mode).toBe("deep-build");
    expect(profile.maxTokens).toBe(16384);
    expect(profile.enableContinuousWork).toBe(true);
  });

  it("should track mode history", () => {
    service.setMode("quick-fix", "proj-1", "quick fix");
    service.setMode("build", "proj-2");
    const history = service.getModeHistory();
    expect(history.length).toBeGreaterThanOrEqual(2);
  });

  it("should filter mode history by project", () => {
    service.setMode("quick-fix", "proj-filter");
    const history = service.getModeHistory("proj-filter");
    expect(history.every(h => h.projectId === "proj-filter")).toBe(true);
  });

  it("should return stats with mode usage", () => {
    const stats = service.getStats();
    expect(stats.currentMode).toBeDefined();
    expect(stats).toHaveProperty("projectCount");
    expect(stats).toHaveProperty("modeUsage");
    expect(stats.modeUsage).toHaveProperty("quick-fix");
    expect(stats.modeUsage).toHaveProperty("build");
    expect(stats.modeUsage).toHaveProperty("deep-build");
  });
});
