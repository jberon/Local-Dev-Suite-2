import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock("../context-budget.service", () => ({
  contextBudgetService: {
    calculateBudget: vi.fn(),
  },
}));

vi.mock("../context-pruning.service", () => ({
  contextPruningService: {
    pruneContext: vi.fn(),
    needsPruning: vi.fn(),
  },
}));

vi.mock("../auto-context-injection.service", () => ({
  autoContextInjectionService: {
    injectContext: vi.fn(),
  },
}));

import { contextBudgetService } from "../context-budget.service";
import { contextPruningService } from "../context-pruning.service";
import { autoContextInjectionService } from "../auto-context-injection.service";

describe("ContextManagementService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allocateBudget() delegates to contextBudgetService.calculateBudget", async () => {
    const mockBudget = {
      totalTokens: 8000,
      allocations: {},
      files: [],
      overflow: false,
    };
    vi.mocked(contextBudgetService.calculateBudget).mockResolvedValue(mockBudget as any);

    const { contextManagementService } = await import("../context-management.service");
    const config = { maxTokens: 8000, taskProfile: "coding" as const };
    const result = await contextManagementService.allocateBudget("proj-1", "test prompt", config);

    expect(contextBudgetService.calculateBudget).toHaveBeenCalledWith(
      "proj-1",
      "test prompt",
      config,
      []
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

    const { contextManagementService } = await import("../context-management.service");
    const files = [{ path: "file.ts", content: "code" }];
    const result = contextManagementService.injectContext("proj-1", "target.ts", files, 8000);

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

    const { contextManagementService } = await import("../context-management.service");
    const messages = [
      { role: "user" as const, content: "hello" },
      { role: "assistant" as const, content: "hi" },
    ];
    const result = await contextManagementService.pruneContext(messages);

    expect(contextPruningService.pruneContext).toHaveBeenCalledWith(messages, {}, undefined);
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

    const { contextManagementService } = await import("../context-management.service");
    const customConfig = { maxTokens: 16000 };
    const summarizer = vi.fn();
    await contextManagementService.pruneContext([], customConfig, summarizer);

    expect(contextPruningService.pruneContext).toHaveBeenCalledWith([], customConfig, summarizer);
  });
});
