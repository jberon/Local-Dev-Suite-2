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
  LLM_DEFAULTS: { temperature: { planner: 0.3, builder: 0.7, reviewer: 0.4 } },
  generateCompletion: vi.fn(() => Promise.resolve("")),
}));

vi.mock("../web-search.service", () => ({
  searchWeb: vi.fn(() => Promise.resolve({ success: false, results: [] })),
  formatSearchResultsForContext: vi.fn(() => ""),
}));
vi.mock("../dream-team.service", () => ({
  createDreamTeamService: vi.fn(() => ({ analyze: vi.fn(), reviewCode: vi.fn() })),
}));
vi.mock("@shared/schema", () => ({
  llmSettingsSchema: { parse: vi.fn() },
  CORE_DREAM_TEAM: [],
  detectModelRole: vi.fn(() => "builder"),
  getOptimalTemperature: vi.fn(() => 0.7),
}));
vi.mock("../smart-context.service", () => ({
  smartContextService: { buildOptimizedContext: vi.fn(() => ({ selectedFiles: [], summarizedHistory: "", relevantMemory: "", tokenUsage: { files: 0, history: 0, memory: 0, total: 0 } })) },
}));
vi.mock("../feedback-learning.service", () => ({
  feedbackLearningService: { recordFeedback: vi.fn() },
}));
vi.mock("../extended-thinking.service", () => ({
  extendedThinkingService: { think: vi.fn() },
}));
vi.mock("../../prompts/enhanced-prompts", () => ({
  buildEnhancedPlanningPrompt: vi.fn(() => ""),
  buildEnhancedBuildingPrompt: vi.fn(() => ""),
  buildEnhancedReviewPrompt: vi.fn(() => ""),
}));
vi.mock("../task-decomposition.service", () => ({}));
vi.mock("../project-memory.service", () => ({
  projectMemoryService: { getMemory: vi.fn(), saveMemory: vi.fn() },
}));
vi.mock("../auto-fix-loop.service", () => ({
  autoFixLoopService: { createSession: vi.fn(), runLoop: vi.fn() },
}));
vi.mock("../refactoring-agent.service", () => ({}));
vi.mock("../runtime-feedback.service", () => ({
  runtimeFeedbackService: { recordFeedback: vi.fn() },
}));
vi.mock("../local-model-optimizer.service", () => ({
  localModelOptimizerService: {
    optimizePromptForModel: vi.fn((model: string, sys: string, usr: string) => ({
      systemPrompt: sys, userPrompt: usr, temperature: 0.7, maxTokens: 4096
    })),
    getModelProfile: vi.fn(() => ({ family: "qwen", contextWindow: 32768 })),
  },
}));
vi.mock("../context-budget.service", () => ({
  contextBudgetService: {
    getOptimalProfileForTask: vi.fn(() => "coding"),
    calculateLocalModelAllocation: vi.fn(() => ({ fewShotExamples: 500 })),
    calculateM4OptimizedAllocation: vi.fn(() => ({ available: 4096 })),
    getM4OptimizedPreset: vi.fn(() => null),
  },
}));
vi.mock("../few-shot-cache.service", () => ({
  fewShotCacheService: {
    getExamplesForTask: vi.fn(() => []),
    formatExamplesForModelFamily: vi.fn(() => ""),
  },
}));
vi.mock("../v2-orchestrator.service", () => ({
  v2OrchestratorService: { initialize: vi.fn(), prepareGeneration: vi.fn() },
}));
vi.mock("./orchestrator/model-instructions", () => ({
  getModelInstructions: vi.fn(() => ""),
}));
vi.mock("./orchestrator/json-parser", () => ({
  safeParseJSON: vi.fn(() => null),
}));
vi.mock("./orchestrator/types", () => ({}));
vi.mock("./orchestrator/prompts", () => ({
  PLANNING_PROMPT: "Plan:", BUILDING_PROMPT: "Build:", FIX_PROMPT: "Fix:",
  DIAGNOSIS_PROMPT: "Diagnose:", REVIEW_PROMPT: "Review:",
}));
vi.mock("./orchestrator/validation", () => ({
  validateCode: vi.fn(() => ({ valid: true, errors: [] })),
}));
vi.mock("./orchestrator/enhanced-ops", () => ({
  decomposeRequest: vi.fn(() => []),
  recordToMemory: vi.fn(),
  runEnhancedAutoFix: vi.fn(),
  runUIUXAnalysis: vi.fn(),
  runRefactoringPass: vi.fn(),
  getProjectContext: vi.fn(() => ({})),
}));
vi.mock("../output-parser.service", () => ({
  outputParserService: { parse: vi.fn() },
}));
vi.mock("../adaptive-temperature.service", () => ({
  adaptiveTemperatureService: { getTemperature: vi.fn(() => 0.7) },
}));
vi.mock("../conversation-memory.service", () => ({
  conversationMemoryService: {
    compressHistory: vi.fn(() => ({ compressionRatio: 1.0, totalOriginalTokens: 0, totalCompressedTokens: 0 })),
    buildContextPrompt: vi.fn(() => ""),
  },
}));
vi.mock("../smart-retry.service", () => ({
  smartRetryService: { shouldRetry: vi.fn(() => false) },
}));
vi.mock("../prompt-chunking.service", () => ({
  promptChunkingService: { chunk: vi.fn() },
}));

import { AIOrchestrator } from "../orchestrator.service";

describe("AIOrchestrator", () => {
  let orchestrator: AIOrchestrator;
  const mockOnEvent = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    const settings = {
      model: "test-model",
      endpoint: "http://localhost:1234/v1",
      useDualModels: false,
    } as any;
    orchestrator = new AIOrchestrator(settings, mockOnEvent, "test-project");
  });

  it("should create with initial planning state", () => {
    const state = (orchestrator as any).state;
    expect(state.phase).toBe("planning");
    expect(state.currentTaskIndex).toBe(0);
    expect(state.generatedCode).toBe("");
    expect(state.validationErrors).toEqual([]);
    expect(state.fixAttempts).toBe(0);
    expect(state.maxFixAttempts).toBe(3);
  });

  it("should set up dream team with single model when useDualModels is false", () => {
    const settings = {
      model: "test-model",
      endpoint: "http://localhost:1234/v1",
      useDualModels: false,
    } as any;
    const orch = new AIOrchestrator(settings, mockOnEvent, "test-project");
    expect((orch as any).dreamTeam).toBeDefined();
  });

  it("should configure dream team with planner model when useDualModels is true", () => {
    const settings = {
      model: "builder-model",
      plannerModel: "planner-model",
      endpoint: "http://localhost:1234/v1",
      useDualModels: true,
    } as any;
    const orch = new AIOrchestrator(settings, mockOnEvent, "test-project");
    expect((orch as any).dreamTeam).toBeDefined();
  });

  it("should optimize prompts for local models", () => {
    const result = (orchestrator as any).optimizeForLocalModel(
      "You are a planner",
      "Build a todo app",
      "planning"
    );
    expect(result.systemPrompt).toBeDefined();
    expect(result.userPrompt).toBeDefined();
    expect(result.temperature).toBeDefined();
    expect(result.maxTokens).toBeDefined();
  });

  it("should emit events via onEvent callback", () => {
    (orchestrator as any).emit({ type: "status", message: "Testing" });
    expect(mockOnEvent).toHaveBeenCalledWith({ type: "status", message: "Testing" });
  });
});
