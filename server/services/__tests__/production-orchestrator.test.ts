import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock("../../llm-client", () => ({
  createLLMClient: vi.fn(() => ({
    chat: { completions: { create: vi.fn() } },
    models: { list: vi.fn(() => Promise.resolve({ data: [] })) },
  })),
  LLM_DEFAULTS: { temperature: { planner: 0.3, builder: 0.7 } },
  generateCompletion: vi.fn(() => Promise.resolve("")),
}));

vi.mock("../web-search.service", () => ({
  searchWeb: vi.fn(() => Promise.resolve({ success: false, results: [] })),
  formatSearchResultsForContext: vi.fn(() => ""),
}));

vi.mock("../app-classifier.service", () => ({
  classifyAppType: vi.fn(() => "web-app"),
  getAppTemplate: vi.fn(() => null),
  getClassificationContext: vi.fn(() => ""),
  validateGeneratedContent: vi.fn(() => ({ valid: true, issues: [] })),
}));

import { ProductionOrchestrator, type ProductionState } from "../production-orchestrator.service";

describe("ProductionOrchestrator", () => {
  let orchestrator: ProductionOrchestrator;
  const mockOnEvent = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    const settings = {
      model: "test-model",
      endpoint: "http://localhost:1234/v1",
      useDualModels: false,
    } as any;
    orchestrator = new ProductionOrchestrator(settings, mockOnEvent);
  });

  it("should create initial state with planning phase", () => {
    const state = (orchestrator as any).state as ProductionState;
    expect(state.phase).toBe("planning");
    expect(state.files).toEqual([]);
    expect(state.fixAttempts).toBe(0);
    expect(state.maxFixAttempts).toBe(3);
    expect(state.webSearchResults).toBe("");
  });

  it("should use planner model config when useDualModels is true", () => {
    const settings = {
      model: "builder-model",
      plannerModel: "planner-model",
      builderModel: "builder-model",
      endpoint: "http://localhost:1234/v1",
      useDualModels: true,
      plannerTemperature: 0.2,
      builderTemperature: 0.8,
    } as any;
    const orch = new ProductionOrchestrator(settings, mockOnEvent);
    const plannerConfig = (orch as any).getPlannerConfig();
    expect(plannerConfig.model).toBe("planner-model");
    expect(plannerConfig.temperature).toBe(0.2);
  });

  it("should use single model config when useDualModels is false", () => {
    const settings = {
      model: "single-model",
      endpoint: "http://localhost:1234/v1",
      useDualModels: false,
    } as any;
    const orch = new ProductionOrchestrator(settings, mockOnEvent);
    const plannerConfig = (orch as any).getPlannerConfig();
    expect(plannerConfig.model).toBe("single-model");

    const builderConfig = (orch as any).getBuilderConfig();
    expect(builderConfig.model).toBe("single-model");
  });

  it("abort should set aborted flag", () => {
    expect((orchestrator as any).aborted).toBe(false);
    orchestrator.abort();
    expect((orchestrator as any).aborted).toBe(true);
  });

  it("abort should set aborted to true and be idempotent", () => {
    orchestrator.abort();
    expect((orchestrator as any).aborted).toBe(true);
    orchestrator.abort();
    expect((orchestrator as any).aborted).toBe(true);
  });
});
