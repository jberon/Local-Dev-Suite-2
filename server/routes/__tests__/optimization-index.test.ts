import { describe, it, expect, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));
vi.mock("../../storage", () => ({ storage: {} }));
vi.mock("../../llm-client", () => ({
  LLM_DEFAULTS: { temperature: { planner: 0.2, builder: 0.4 } },
  generateCompletion: vi.fn(),
  checkConnection: vi.fn(),
  isCloudProviderActive: vi.fn(),
}));
vi.mock("../../lib/constants", async () => {
  const actual = await vi.importActual("../../lib/constants");
  return {
    ...actual,
    LLM: { DEFAULT_ENDPOINT: "http://localhost:1234/v1" },
    TIMING: {},
    LIMITS: {},
  };
});
vi.mock("@shared/schema", () => ({
  getOptimalTemperature: vi.fn().mockReturnValue(0.3),
}));

vi.mock("../optimization/image-import.routes", () => {
  const { Router } = require("express");
  return { default: Router() };
});
vi.mock("../optimization/templates.routes", () => {
  const { Router } = require("express");
  return { default: Router() };
});
vi.mock("../optimization/model-router.routes", () => {
  const { Router } = require("express");
  return { default: Router() };
});
vi.mock("../optimization/visual-editor.routes", () => {
  const { Router } = require("express");
  return { default: Router() };
});
vi.mock("../optimization/code-quality.routes", () => {
  const { Router } = require("express");
  return { default: Router() };
});
vi.mock("../optimization/static-deploy.routes", () => {
  const { Router } = require("express");
  return { default: Router() };
});
vi.mock("../optimization/alerts.routes", () => ({
  registerAlertsRoutes: vi.fn(),
}));
vi.mock("../optimization/analysis.routes", () => ({
  registerAnalysisRoutes: vi.fn(),
}));
vi.mock("../optimization/autonomy.routes", () => ({
  registerAutonomyRoutes: vi.fn(),
}));
vi.mock("../optimization/build-mode.routes", () => ({
  registerBuildModeRoutes: vi.fn(),
}));
vi.mock("../optimization/context.routes", () => ({
  registerContextRoutes: vi.fn(),
}));
vi.mock("../optimization/deployment.routes", () => ({
  registerDeploymentRoutes: vi.fn(),
}));
vi.mock("../optimization/design-mode.routes", () => ({
  registerDesignModeRoutes: vi.fn(),
}));
vi.mock("../optimization/documentation.routes", () => ({
  registerDocumentationRoutes: vi.fn(),
}));
vi.mock("../optimization/intelligence.routes", () => ({
  registerIntelligenceRoutes: vi.fn(),
}));
vi.mock("../optimization/performance.routes", () => ({
  registerPerformanceRoutes: vi.fn(),
}));
vi.mock("../optimization/reasoning.routes", () => ({
  registerReasoningRoutes: vi.fn(),
}));
vi.mock("../optimization/security.routes", () => ({
  registerSecurityRoutes: vi.fn(),
}));
vi.mock("../optimization/validation.routes", () => ({
  registerValidationRoutes: vi.fn(),
}));

import { registerAlertsRoutes } from "../optimization/alerts.routes";
import { registerAnalysisRoutes } from "../optimization/analysis.routes";
import { registerAutonomyRoutes } from "../optimization/autonomy.routes";
import { registerBuildModeRoutes } from "../optimization/build-mode.routes";
import { registerContextRoutes } from "../optimization/context.routes";
import { registerDeploymentRoutes } from "../optimization/deployment.routes";
import { registerDesignModeRoutes } from "../optimization/design-mode.routes";
import { registerDocumentationRoutes } from "../optimization/documentation.routes";
import { registerIntelligenceRoutes } from "../optimization/intelligence.routes";
import { registerPerformanceRoutes } from "../optimization/performance.routes";
import { registerReasoningRoutes } from "../optimization/reasoning.routes";
import { registerSecurityRoutes } from "../optimization/security.routes";
import { registerValidationRoutes } from "../optimization/validation.routes";
import router from "../optimization/index";

describe("optimization index router", () => {
  it("exports a router", () => {
    expect(router).toBeDefined();
    expect(router.stack).toBeDefined();
    expect(Array.isArray(router.stack)).toBe(true);
  });

  it("has expected number of mounted layers", () => {
    expect(router.stack.length).toBeGreaterThanOrEqual(6);
  });

  it("mounts at least 6 sub-routers", () => {
    const routerLayers = router.stack.filter(
      (l: any) => l.handle && l.handle.stack !== undefined
    );
    expect(routerLayers.length).toBeGreaterThanOrEqual(6);
  });

  it("called registerAlertsRoutes with router", () => {
    expect(registerAlertsRoutes).toHaveBeenCalledWith(expect.anything());
  });

  it("called registerAnalysisRoutes with router", () => {
    expect(registerAnalysisRoutes).toHaveBeenCalledWith(expect.anything());
  });

  it("called registerAutonomyRoutes with router", () => {
    expect(registerAutonomyRoutes).toHaveBeenCalledWith(expect.anything());
  });

  it("called registerBuildModeRoutes with router", () => {
    expect(registerBuildModeRoutes).toHaveBeenCalledWith(expect.anything());
  });

  it("called registerContextRoutes with router", () => {
    expect(registerContextRoutes).toHaveBeenCalledWith(expect.anything());
  });

  it("called registerDeploymentRoutes with router", () => {
    expect(registerDeploymentRoutes).toHaveBeenCalledWith(expect.anything());
  });

  it("called registerDesignModeRoutes with router", () => {
    expect(registerDesignModeRoutes).toHaveBeenCalledWith(expect.anything());
  });

  it("called registerDocumentationRoutes with router", () => {
    expect(registerDocumentationRoutes).toHaveBeenCalledWith(expect.anything());
  });

  it("called registerIntelligenceRoutes with router", () => {
    expect(registerIntelligenceRoutes).toHaveBeenCalledWith(expect.anything());
  });

  it("called registerPerformanceRoutes with router", () => {
    expect(registerPerformanceRoutes).toHaveBeenCalledWith(expect.anything());
  });

  it("called registerReasoningRoutes with router", () => {
    expect(registerReasoningRoutes).toHaveBeenCalledWith(expect.anything());
  });

  it("called registerSecurityRoutes with router", () => {
    expect(registerSecurityRoutes).toHaveBeenCalledWith(expect.anything());
  });

  it("called registerValidationRoutes with router", () => {
    expect(registerValidationRoutes).toHaveBeenCalledWith(expect.anything());
  });
});
