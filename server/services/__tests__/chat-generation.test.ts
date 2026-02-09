import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock("../../routes/generation/index", () => ({
  storage: {
    getProject: vi.fn(),
    updateProject: vi.fn(),
    addMessage: vi.fn(),
  },
  LLM_DEFAULTS: { temperature: { planner: 0.3, builder: 0.7 } },
  getActiveLLMClient: vi.fn(() => ({
    client: { chat: { completions: { create: vi.fn() } } },
    isCloud: false,
  })),
  SYSTEM_PROMPT: "You are a helpful assistant",
  REFINEMENT_SYSTEM: "You are a refinement assistant",
  searchWeb: vi.fn(),
  formatSearchResultsForContext: vi.fn(() => ""),
  shouldUseWebSearch: vi.fn(() => Promise.resolve({ needsWeb: false })),
  decideWebSearchAction: vi.fn(() => ({ action: "skip", reason: "disabled" })),
  getModelForPhase: vi.fn(() => ({ model: "test-model", temperature: 0.7 })),
  validateCodeSyntax: vi.fn(() => ({ valid: true, errors: [], suggestions: [] })),
  extractLLMLimitations: vi.fn((code: string) => ({ cleanedCode: code, limitations: [] })),
  extractCodeFromLLMResponse: vi.fn((content: string) => content),
  attemptCodeFix: vi.fn(),
}));

vi.mock("../generation-tracker.service", () => ({
  generationTracker: { start: vi.fn(), complete: vi.fn(), fail: vi.fn(), updatePhase: vi.fn() },
}));
vi.mock("../code-quality-pipeline.service", () => ({
  codeQualityPipelineService: { runPipeline: vi.fn() },
}));
vi.mock("../iterative-refinement.service", () => ({
  iterativeRefinementService: { refine: vi.fn() },
}));
vi.mock("../dependency-graph.service", () => ({
  dependencyGraphService: { buildRefinementContext: vi.fn() },
}));
vi.mock("../prompt-decomposer.service", () => ({
  promptDecomposerService: { decompose: vi.fn(), shouldDecompose: vi.fn(() => false) },
}));
vi.mock("../project-state.service", () => ({
  projectStateService: { initializeState: vi.fn(), recordRefinement: vi.fn() },
}));
vi.mock("../initializer.service", () => ({
  initializerService: { markFeaturesByCode: vi.fn() },
}));
vi.mock("../sequential-build.service", () => ({
  sequentialBuildService: { build: vi.fn() },
}));
vi.mock("../two-pass-context.service", () => ({
  twoPassContextService: { reduceContext: vi.fn(() => ({ reducedFiles: [], originalTokens: 0, reducedTokens: 0 })) },
}));
vi.mock("../hooks.service", () => ({
  hooksService: { fireHooks: vi.fn(() => Promise.resolve([])) },
}));
vi.mock("../closed-loop-autofix.service", () => ({
  closedLoopAutoFixService: { validateAndFix: vi.fn(() => ({ wasFixed: false, errorsFixed: 0, finalCode: "" })) },
}));
vi.mock("../model-router.service", () => ({
  modelRouterService: { routeTask: vi.fn(), isEnabled: vi.fn(() => false) },
}));

import { ChatGenerationService } from "../chat-generation.service";

describe("ChatGenerationService", () => {
  let service: ChatGenerationService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ChatGenerationService();
  });

  it("should instantiate without errors", () => {
    expect(service).toBeDefined();
  });

  it("handleChat should throw when project is not found", async () => {
    const { storage } = await import("../../routes/generation/index");
    (storage.getProject as any).mockResolvedValue(null);

    const sse = { write: vi.fn(), isConnected: vi.fn(() => true) };
    const settings = { model: "test-model", endpoint: "http://localhost:1234/v1" } as any;

    await expect(service.handleChat("nonexistent", "hello", settings, sse)).rejects.toThrow("Project not found");
  });

  it("handleRefine should throw when project has no generated code", async () => {
    const { storage } = await import("../../routes/generation/index");
    (storage.getProject as any).mockResolvedValue({ id: "p1", messages: [], generatedCode: null });

    const sse = { write: vi.fn(), isConnected: vi.fn(() => true) };
    const settings = { model: "test-model", endpoint: "http://localhost:1234/v1" } as any;

    await expect(service.handleRefine("p1", "make it blue", settings, sse)).rejects.toThrow("No generated code to refine");
  });

  it("handleRefine should throw when project is not found", async () => {
    const { storage } = await import("../../routes/generation/index");
    (storage.getProject as any).mockResolvedValue(null);

    const sse = { write: vi.fn(), isConnected: vi.fn(() => true) };
    const settings = { model: "test-model", endpoint: "http://localhost:1234/v1" } as any;

    await expect(service.handleRefine("nonexistent", "refine", settings, sse)).rejects.toThrow("Project not found");
  });

  it("destroy should be callable without errors", () => {
    expect(() => service.destroy()).not.toThrow();
  });
});
