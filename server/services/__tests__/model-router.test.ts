import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/constants", () => ({
  TIMING: { KV_CACHE_TTL_MS: 300000 },
  LLM: { DEFAULT_ENDPOINT: "http://localhost:1234/v1" },
}));

vi.mock("../local-model-optimizer.service", () => ({
  localModelOptimizerService: {
    getModelProfile: vi.fn(() => ({ family: "qwen", contextWindow: 32768 })),
  },
}));

import { modelRouterService } from "../model-router.service";

describe("ModelRouterService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("analyzeTask should classify formatting tasks as simple", () => {
    const analysis = modelRouterService.analyzeTask("format this code with prettier");
    expect(analysis.taskType).toBe("format");
    expect(analysis.complexity).toBe("simple");
    expect(analysis.contextRequired).toBe("minimal");
    expect(analysis.features).toContain("formatting");
  });

  it("analyzeTask should classify debug tasks as moderate", () => {
    const analysis = modelRouterService.analyzeTask("fix this bug in the login form");
    expect(analysis.taskType).toBe("debug");
    expect(analysis.complexity).toBe("moderate");
    expect(analysis.contextRequired).toBe("extensive");
    expect(analysis.features).toContain("debugging");
  });

  it("analyzeTask should classify large planning tasks as complex", () => {
    const longPrompt = "plan the architecture for a full-stack authentication system with security and role permissions. " +
      "Include database schema design, API endpoints, middleware, session management, OAuth2 integration, " +
      "rate limiting, input validation, CSRF protection, and comprehensive coverage. " +
      "The system needs user registration, email sending, password reset, two-factor authentication, " +
      "role-based access control, audit logging, and admin dashboard. Consider scalability and performance. " +
      "Design the frontend components, state management, routing, and resilience patterns. " +
      "Include deployment configuration, CI/CD pipeline, monitoring, and alerting setup. " +
      "Plan the database migrations, seed data, and backup strategy. Document all API endpoints.";
    const analysis = modelRouterService.analyzeTask(longPrompt);
    expect(analysis.taskType).toBe("plan");
    expect(analysis.complexity).toBe("complex");
    expect(analysis.features).toContain("planning");
    expect(analysis.features).toContain("security");
  });

  it("routeTask should route formatting to fast tier", () => {
    const decision = modelRouterService.routeTask("format this code");
    expect(decision.tier).toBe("fast");
    expect(decision.confidence).toBeGreaterThan(0.8);
    expect(decision.selectedModel).toBeDefined();
  });

  it("routeTask should route planning to powerful tier", () => {
    const decision = modelRouterService.routeTask("plan the full-stack architecture");
    expect(decision.tier).toBe("powerful");
    expect(decision.confidence).toBeGreaterThan(0.8);
  });

  it("routeTask should return default routing when disabled", () => {
    modelRouterService.configure({ enabled: false });
    const decision = modelRouterService.routeTask("any prompt");
    expect(decision.tier).toBe("balanced");
    expect(decision.reason).toContain("Default routing");
    expect(decision.confidence).toBe(1.0);
    modelRouterService.configure({ enabled: true, autoRouting: true });
  });

  it("recordRoutingResult should track history", () => {
    modelRouterService.recordRoutingResult("test task", "fast", true);
    modelRouterService.recordRoutingResult("test task 2", "balanced", false);

    const stats = modelRouterService.getRoutingStats();
    expect(stats.totalRoutes).toBeGreaterThanOrEqual(2);
    expect(stats.tierDistribution.fast).toBeGreaterThanOrEqual(1);
    expect(stats.tierDistribution.balanced).toBeGreaterThanOrEqual(1);
  });

  it("routeWithCloudFallback should return local decision for simple tasks", () => {
    const decision = modelRouterService.routeWithCloudFallback("format this code");
    expect(decision.selectedEndpoint).not.toBe("cloud");
  });

  it("getRoutingExplanation should return a human-readable string", () => {
    const decision = modelRouterService.routeTask("build a component");
    const explanation = modelRouterService.getRoutingExplanation(decision);
    expect(explanation).toContain("Selected model:");
    expect(explanation).toContain("Reason:");
    expect(explanation).toContain("Confidence:");
  });
});
