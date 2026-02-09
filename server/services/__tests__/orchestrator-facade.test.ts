import { describe, it, expect, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock("../orchestrator.service", () => ({
  AIOrchestrator: vi.fn(),
}));
vi.mock("../production-orchestrator.service", () => ({
  ProductionOrchestrator: vi.fn(),
}));
vi.mock("../v2-orchestrator.service", () => ({
  v2OrchestratorService: { initialize: vi.fn(), prepareGeneration: vi.fn() },
}));
vi.mock("../parallel-pipeline-orchestrator.service", () => ({
  parallelPipelineOrchestrator: {
    executePipeline: vi.fn(),
    getPipelineState: vi.fn(),
    getActivePipelines: vi.fn(),
    cancelPipeline: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
  },
}));

import { OrchestratorFacade } from "../orchestrator-facade.service";

describe("OrchestratorFacade", () => {
  it("resolveRoute returns 'standard' when no dual models or production mode", () => {
    const facade = new OrchestratorFacade();
    const settings = { model: "gpt-4", useDualModels: false, productionMode: false } as any;
    const route = (facade as any).resolveRoute(settings);
    expect(route).toBe("standard");
  });

  it("resolveRoute returns 'v2-enhanced' when useDualModels is true but not production", () => {
    const facade = new OrchestratorFacade();
    const settings = { model: "gpt-4", useDualModels: true, productionMode: false } as any;
    const route = (facade as any).resolveRoute(settings);
    expect(route).toBe("v2-enhanced");
  });

  it("resolveRoute returns 'production' when both productionMode and useDualModels are true", () => {
    const facade = new OrchestratorFacade();
    const settings = { model: "gpt-4", useDualModels: true, productionMode: true } as any;
    const route = (facade as any).resolveRoute(settings);
    expect(route).toBe("production");
  });

  it("resolveRoute returns 'standard' when productionMode is true but useDualModels is false", () => {
    const facade = new OrchestratorFacade();
    const settings = { model: "gpt-4", useDualModels: false, productionMode: true } as any;
    const route = (facade as any).resolveRoute(settings);
    expect(route).toBe("standard");
  });

  it("resolveRoute returns 'standard' for default/empty settings", () => {
    const facade = new OrchestratorFacade();
    const settings = { model: "gpt-4" } as any;
    const route = (facade as any).resolveRoute(settings);
    expect(route).toBe("standard");
  });
});
