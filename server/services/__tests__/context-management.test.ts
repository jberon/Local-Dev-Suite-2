import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock("../context-budget.service", () => ({
  contextBudgetService: {
    calculateBudget: vi.fn(),
    calculateLocalModelAllocation: vi.fn(),
  },
}));

vi.mock("../context-pruning.service", () => ({
  contextPruningService: {
    pruneContext: vi.fn(),
    needsPruning: vi.fn(),
    getEstimationStats: vi.fn(() => ({})),
  },
}));

vi.mock("../auto-context-injection.service", () => ({
  autoContextInjectionService: {
    injectContext: vi.fn(),
  },
}));

vi.mock("../smart-context.service", () => ({
  smartContextService: {
    buildOptimizedContext: vi.fn(),
    updateProjectMemory: vi.fn(),
  },
}));

vi.mock("../semantic-context.service", () => ({
  semanticContextService: {
    retrieve: vi.fn(),
  },
}));

vi.mock("../two-pass-context.service", () => ({
  twoPassContextService: {
    reduceContext: vi.fn(),
  },
}));

import { contextBudgetService } from "../context-budget.service";
import { contextPruningService } from "../context-pruning.service";
import { autoContextInjectionService } from "../auto-context-injection.service";

describe("ContextManagerService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allocateBudget() delegates to contextBudgetService.calculateLocalModelAllocation", async () => {
    const mockBudget = {
      totalTokens: 8000,
      allocations: {},
      files: [],
      overflow: false,
    };
    vi.mocked(contextBudgetService.calculateLocalModelAllocation).mockReturnValue(mockBudget as any);

    const { contextManagerService } = await import("../context-manager.service");
    const result = contextManagerService.allocateBudget("test-model", "coding" as any);

    expect(contextBudgetService.calculateLocalModelAllocation).toHaveBeenCalledWith(
      "test-model",
      "coding"
    );
    expect(result).toEqual(mockBudget);
  });

  it("injectContext() delegates to autoContextInjectionService.injectContext", async () => {
    const mockInjection = {
      injectedFiles: [{ path: "file.ts", content: "code", relevanceScore: 0.9, reason: "import" }],
      totalTokensEstimate: 500,
      pruningApplied: false,
      contextSummary: "1 file injected",
    };
    vi.mocked(autoContextInjectionService.injectContext).mockReturnValue(mockInjection);

    const { contextManagerService } = await import("../context-manager.service");
    const files = [{ path: "file.ts", content: "code" }];
    const result = contextManagerService.injectContext("proj-1", "target.ts", files, 8000);

    expect(autoContextInjectionService.injectContext).toHaveBeenCalledWith(
      "proj-1",
      "target.ts",
      files,
      8000
    );
    expect(result).toEqual(mockInjection);
  });

  it("pruneContext() delegates to contextPruningService.pruneContext", async () => {
    const mockPruning = {
      messages: [],
      prunedCount: 2,
      summarizedCount: 1,
      originalTokens: 5000,
      finalTokens: 3000,
      compressionRatio: 0.6,
    };
    vi.mocked(contextPruningService.pruneContext).mockResolvedValue(mockPruning);

    const { contextManagerService } = await import("../context-manager.service");
    const messages = [
      { role: "user" as const, content: "hello" },
      { role: "assistant" as const, content: "hi" },
    ];
    const result = await contextManagerService.pruneContext(messages);

    expect(contextPruningService.pruneContext).toHaveBeenCalledWith(messages);
    expect(result).toEqual(mockPruning);
  });

  it("pruneContext() passes custom config and summarizer", async () => {
    const mockPruning = {
      messages: [],
      prunedCount: 0,
      summarizedCount: 0,
      originalTokens: 1000,
      finalTokens: 1000,
      compressionRatio: 1,
    };
    vi.mocked(contextPruningService.pruneContext).mockResolvedValue(mockPruning);

    const { contextManagerService } = await import("../context-manager.service");
    const customConfig = { maxTokens: 16000 };
    const summarizer = vi.fn();
    await contextManagerService.pruneContext([], customConfig, summarizer);

    expect(contextPruningService.pruneContext).toHaveBeenCalledWith([], customConfig, summarizer);
  });
});
