import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/constants", () => ({
  TIMING: { PROMPT_CACHE_TTL_MS: 60000, KV_CACHE_TTL_MS: 300000 },
  LIMITS: { MAX_CACHE_ENTRIES: 100 },
  LLM: { DEFAULT_ENDPOINT: "http://localhost:1234/v1" },
}));

vi.mock("../speculative-decoding.service", () => ({
  speculativeDecodingService: {
    isEnabled: vi.fn(() => false),
    selectOptimalPair: vi.fn(() => null),
    getConfig: vi.fn(() => ({ maxDraftTokens: 5 })),
  },
}));
vi.mock("../quantization-detector.service", () => ({
  quantizationDetectorService: {
    detectQuantizationLevel: vi.fn(() => "unknown"),
    getQuantizationProfile: vi.fn(() => ({ recommendedContextMultiplier: 1.0 })),
  },
}));
vi.mock("../kv-cache.service", () => ({
  kvCacheService: { isEnabled: vi.fn(() => false), findCacheHit: vi.fn(() => null) },
}));
vi.mock("../local-embedding.service", () => ({
  localEmbeddingService: { isEnabled: vi.fn(() => false), getEmbedding: vi.fn(() => Promise.resolve([])) },
}));
vi.mock("../hardware-optimizer.service", () => ({
  hardwareOptimizerService: {
    getHardwareProfile: vi.fn(() => ({ platform: "linux", cpuCores: 4, gpuType: "none" })),
    getOptimizationConfig: vi.fn(() => ({ gpuLayers: 0, batchSize: 512, contextLength: 8192 })),
  },
}));
vi.mock("../model-router.service", () => ({
  modelRouterService: {
    isEnabled: vi.fn(() => false),
    routeTask: vi.fn(() => ({
      selectedModel: "test-model",
      selectedEndpoint: "http://localhost:1234/v1",
      tier: "balanced",
      reason: "test",
      confidence: 0.9,
      alternativeModels: [],
    })),
  },
}));
vi.mock("../streaming-budget.service", () => ({
  streamingBudgetService: {
    isEnabled: vi.fn(() => false),
    startSession: vi.fn(() => ({ id: "session-1", maxTokens: 4096 })),
    endSession: vi.fn(),
  },
}));
vi.mock("../conversation-compressor.service", () => ({
  conversationCompressorService: {
    shouldCompress: vi.fn(() => false),
    compressConversation: vi.fn(),
  },
}));
vi.mock("../performance-profiler.service", () => ({
  performanceProfilerService: {
    startOperation: vi.fn(() => "op-1"),
    endOperation: vi.fn(),
  },
}));
vi.mock("../pattern-library.service", () => ({
  patternLibraryService: { findPatterns: vi.fn(() => []) },
}));
vi.mock("../parallel-generation.service", () => ({
  parallelGenerationService: { generate: vi.fn() },
}));
vi.mock("../live-syntax-validator.service", () => ({
  liveSyntaxValidatorService: { validate: vi.fn() },
}));
vi.mock("../code-style-enforcer.service", () => ({
  codeStyleEnforcerService: { enforce: vi.fn() },
}));
vi.mock("../error-learning.service", () => ({
  errorLearningService: {
    getPreventionPrompt: vi.fn(() => ""),
    getInsights: vi.fn(() => []),
    recordError: vi.fn(),
    getAutoFix: vi.fn(() => null),
    getStats: vi.fn(() => ({ totalErrors: 0, patterns: [] })),
  },
}));
vi.mock("../context-budget.service", () => ({
  contextBudgetService: {
    calculateM4OptimizedAllocation: vi.fn(() => ({ available: 4096 })),
    getM4OptimizedPreset: vi.fn(() => null),
  },
}));
vi.mock("../context-manager.service", () => ({
  contextBudgetService: {
    calculateM4OptimizedAllocation: vi.fn(() => ({ available: 4096 })),
    getM4OptimizedPreset: vi.fn(() => null),
  },
}));
vi.mock("../unified-autofix.service", () => ({
  unifiedAutoFixService: {
    enhancePreGeneration: vi.fn((prompt: string) => ({ enhancedPrompt: prompt })),
  },
}));
vi.mock("../code-scaffold-library.service", () => ({
  codeScaffoldLibraryService: { buildScaffoldPromptInjection: vi.fn(() => null) },
}));

import { v2OrchestratorService } from "../v2-orchestrator.service";

describe("V2OrchestratorService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should be a singleton instance", () => {
    expect(v2OrchestratorService).toBeDefined();
    expect(typeof v2OrchestratorService.initialize).toBe("function");
    expect(typeof v2OrchestratorService.configure).toBe("function");
    expect(typeof v2OrchestratorService.prepareGeneration).toBe("function");
  });

  it("configure should merge partial config", () => {
    const originalConfig = { ...(v2OrchestratorService as any).config };
    v2OrchestratorService.configure({ speculativeDecoding: false });
    expect((v2OrchestratorService as any).config.speculativeDecoding).toBe(false);
    v2OrchestratorService.configure(originalConfig);
  });

  it("initialize should set initialized flag", async () => {
    (v2OrchestratorService as any).initialized = false;
    await v2OrchestratorService.initialize();
    expect((v2OrchestratorService as any).initialized).toBe(true);
  });

  it("initialize should be idempotent", async () => {
    (v2OrchestratorService as any).initialized = true;
    await v2OrchestratorService.initialize();
    expect((v2OrchestratorService as any).initialized).toBe(true);
  });

  it("prepareGeneration should return a generation result", async () => {
    const context = {
      prompt: "Build a simple counter component",
      taskType: "build" as const,
      modelName: "test-model",
      projectId: "test-project",
    };

    const result = await v2OrchestratorService.prepareGeneration(context);
    expect(result).toBeDefined();
    expect(result.optimizedContext).toContain("Build a simple counter component");
    expect(result.selectedModel).toBeDefined();
    expect(result.metrics).toBeDefined();
    expect(result.metrics.contextTokens).toBeGreaterThan(0);
  });
});
