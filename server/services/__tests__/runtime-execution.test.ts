import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../db", () => ({ db: null }));

vi.mock("../runtime-feedback.service", () => ({
  runtimeFeedbackService: {
    reportError: vi.fn(() => ({ id: "err-1", type: "runtime", severity: "error", suggestion: "fix it" })),
    getRecentErrors: vi.fn(() => []),
    getUnhandledErrors: vi.fn(() => []),
    markErrorHandled: vi.fn(),
    reportLog: vi.fn(() => ({ id: "log-1", level: "info" })),
    getLogs: vi.fn(() => []),
    getSessionStats: vi.fn(() => null),
    startSession: vi.fn(() => ({ id: "s1", status: "active", startedAt: Date.now() })),
    stopSession: vi.fn(),
    clearSession: vi.fn(),
  },
}));

vi.mock("../unified-autofix.service", () => ({
  unifiedAutoFixService: {
    startAutoFixSession: vi.fn(() => Promise.resolve({ id: "fix-1" })),
    validateAndFix: vi.fn(() => ({ wasFixed: false, errorsFound: 0, errorsFixed: 0 })),
  },
}));

vi.mock("../uiux-agent.service", () => ({
  uiuxAgentService: { analyzeFiles: vi.fn(() => Promise.resolve({ issues: [] })) },
}));

vi.mock("../project-memory.service", () => ({
  projectMemoryService: {
    buildDependencyGraph: vi.fn(() => Promise.resolve({ nodes: [] })),
    getChangeImpact: vi.fn(() => Promise.resolve({ impacted: [] })),
  },
}));

vi.mock("../dependency-graph.service", () => ({
  dependencyGraphService: {
    buildGraph: vi.fn(() => ({ nodes: new Map(), entryPoints: [] })),
    getContextForRefinement: vi.fn(() => ({ primaryFile: "", contextFiles: [], totalTokenEstimate: 0 })),
  },
}));

vi.mock("../env-detection.service", () => ({
  envDetectionService: { detectEnvVars: vi.fn(() => ({ variables: [], hasSecrets: false, setupInstructions: "" })) },
}));

vi.mock("../prompt-decomposer.service", () => ({
  promptDecomposerService: {
    decompose: vi.fn(() => ({ shouldDecompose: false, complexityScore: 2, originalPrompt: "", steps: [], estimatedTokenSavings: 0, reason: "simple" })),
    buildSequentialPrompts: vi.fn(() => []),
  },
}));

vi.mock("../project-state.service", () => ({
  projectStateService: {
    getState: vi.fn(() => null),
    initializeState: vi.fn(() => ({})),
    detectFeaturesFromCode: vi.fn(() => []),
    recordGeneration: vi.fn(() => ({})),
    recordRefinement: vi.fn(() => ({})),
    updateHealth: vi.fn(),
  },
}));

vi.mock("../initializer.service", () => ({
  initializerService: {
    generateManifest: vi.fn(() => ({})),
    getManifest: vi.fn(() => null),
    markFeaturesByCode: vi.fn(() => null),
  },
}));

vi.mock("../sequential-build.service", () => ({
  sequentialBuildService: {
    createPipeline: vi.fn(() => ({})),
    getPipelineProgress: vi.fn(() => null),
    getNextStep: vi.fn(() => null),
    completeStep: vi.fn(() => ({})),
    failStep: vi.fn(() => ({})),
    getPipelineForProject: vi.fn(() => null),
  },
}));

vi.mock("../context-manager.service", () => ({
  twoPassContextService: {
    reduceContext: vi.fn(() => ({})),
  },
}));

vi.mock("../hooks.service", () => ({
  hooksService: {
    getHooks: vi.fn(() => ({ projectId: "p", hooks: [], executionHistory: [] })),
    addHook: vi.fn(() => ({ id: "h1" })),
    removeHook: vi.fn(() => true),
    toggleHook: vi.fn(() => true),
    fireHooks: vi.fn(() => Promise.resolve([])),
    getExecutionHistory: vi.fn(() => []),
  },
}));

vi.mock("../model-router.service", () => ({
  modelRouterService: {
    getModelPerformanceStats: vi.fn(() => []),
    getRoutingStats: vi.fn(() => ({})),
    getConfig: vi.fn(() => ({ enabled: false, autoRouting: false, fastModel: "", balancedModel: "", powerfulModel: "" })),
  },
}));

import { runtimeExecutionService } from "../runtime-execution.service";
import { runtimeFeedbackService } from "../runtime-feedback.service";
import { unifiedAutoFixService } from "../unified-autofix.service";

describe("RuntimeExecutionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("reportError", () => {
    it("should report an error and return result", () => {
      const result = runtimeExecutionService.reportError("proj1", {
        message: "Uncaught TypeError",
        stack: "at line 5",
        file: "app.tsx",
        line: 5,
      });

      expect(result).toHaveProperty("id", "err-1");
      expect(result).toHaveProperty("type", "runtime");
      expect(runtimeFeedbackService.reportError).toHaveBeenCalledWith("proj1", expect.objectContaining({ message: "Uncaught TypeError" }));
    });
  });

  describe("getErrors", () => {
    it("should get recent errors by default", () => {
      runtimeExecutionService.getErrors("proj1", { limit: 5 });
      expect(runtimeFeedbackService.getRecentErrors).toHaveBeenCalledWith("proj1", 5);
    });

    it("should get unhandled errors when requested", () => {
      runtimeExecutionService.getErrors("proj1", { unhandled: true });
      expect(runtimeFeedbackService.getUnhandledErrors).toHaveBeenCalledWith("proj1");
    });
  });

  describe("markErrorHandled", () => {
    it("should delegate to runtime feedback service", () => {
      runtimeExecutionService.markErrorHandled("proj1", "err-1");
      expect(runtimeFeedbackService.markErrorHandled).toHaveBeenCalledWith("proj1", "err-1");
    });
  });

  describe("reportLog", () => {
    it("should report a log entry", () => {
      const result = runtimeExecutionService.reportLog("proj1", { message: "hello" });
      expect(result).toEqual({ id: "log-1", level: "info" });
    });
  });

  describe("getLogs", () => {
    it("should delegate to runtime feedback service", () => {
      runtimeExecutionService.getLogs("proj1", { level: "error" });
      expect(runtimeFeedbackService.getLogs).toHaveBeenCalled();
    });
  });

  describe("getSessionStats", () => {
    it("should return default stats when no session", () => {
      const stats = runtimeExecutionService.getSessionStats("proj1");
      expect(stats.errorCount).toBe(0);
    });
  });

  describe("startSession", () => {
    it("should start a session and return info", () => {
      const session = runtimeExecutionService.startSession("proj1");
      expect(session).toHaveProperty("id", "s1");
      expect(session).toHaveProperty("status", "active");
    });
  });

  describe("stopSession", () => {
    it("should delegate to runtime feedback service", () => {
      runtimeExecutionService.stopSession("proj1");
      expect(runtimeFeedbackService.stopSession).toHaveBeenCalledWith("proj1");
    });
  });

  describe("clearSession", () => {
    it("should delegate to runtime feedback service", () => {
      runtimeExecutionService.clearSession("proj1");
      expect(runtimeFeedbackService.clearSession).toHaveBeenCalledWith("proj1");
    });
  });

  describe("startAutofix", () => {
    it("should return noErrors when no unhandled errors", async () => {
      vi.mocked(runtimeFeedbackService.getUnhandledErrors).mockReturnValue([]);
      const result = await runtimeExecutionService.startAutofix("proj1");
      expect(result.noErrors).toBe(true);
    });

    it("should start autofix session when errors exist", async () => {
      vi.mocked(runtimeFeedbackService.getUnhandledErrors).mockReturnValue([{ id: "e1" } as any]);
      const result = await runtimeExecutionService.startAutofix("proj1");
      expect(result.noErrors).toBe(false);
      expect(unifiedAutoFixService.startAutoFixSession).toHaveBeenCalled();
    });
  });

  describe("analyzeComplexity", () => {
    it("should return default for empty prompt", () => {
      const result = runtimeExecutionService.analyzeComplexity("");
      expect(result.shouldDecompose).toBe(false);
    });

    it("should return default for invalid input", () => {
      const result = runtimeExecutionService.analyzeComplexity(null as any);
      expect(result.shouldDecompose).toBe(false);
    });
  });

  describe("detectEnv", () => {
    it("should return empty result for empty code", () => {
      const result = runtimeExecutionService.detectEnv("");
      expect(result).toEqual({ variables: [], hasSecrets: false, setupInstructions: "" });
    });
  });

  describe("buildDependencyGraph", () => {
    it("should return empty for no files", () => {
      const result = runtimeExecutionService.buildDependencyGraph("proj1", []);
      expect(result).toEqual({ nodes: [], entryPoints: [] });
    });
  });

  describe("getProjectState", () => {
    it("should return exists false when no state", () => {
      const result = runtimeExecutionService.getProjectState("proj1");
      expect(result.exists).toBe(false);
    });
  });

  describe("handleProjectStateAction", () => {
    it("should handle init action", () => {
      const result = runtimeExecutionService.handleProjectStateAction("proj1", { action: "init" });
      expect(result.success).toBe(true);
    });

    it("should return error for unknown action", () => {
      const result = runtimeExecutionService.handleProjectStateAction("proj1", { action: "unknown" });
      expect(result.success).toBe(false);
    });
  });

  describe("generateTestSuite", () => {
    it("should return empty test suite", () => {
      const result = runtimeExecutionService.generateTestSuite("proj1", "code");
      expect(result.scenarios).toEqual([]);
    });
  });

  describe("recordTestResults", () => {
    it("should return results count", () => {
      const result = runtimeExecutionService.recordTestResults("suite1", [
        { scenarioId: "s1", passed: true, duration: 100 },
      ]);
      expect(result.resultsRecorded).toBe(1);
    });
  });

  describe("getHooks", () => {
    it("should delegate to hooks service", () => {
      const result = runtimeExecutionService.getHooks("proj1");
      expect(result).toHaveProperty("projectId", "p");
    });
  });

  describe("getModelStats", () => {
    it("should return model stats and config", () => {
      const result = runtimeExecutionService.getModelStats();
      expect(result).toHaveProperty("performanceStats");
      expect(result).toHaveProperty("routingStats");
      expect(result).toHaveProperty("config");
    });
  });

  describe("getActivePipeline", () => {
    it("should return inactive when no pipeline", () => {
      const result = runtimeExecutionService.getActivePipeline("proj1");
      expect(result.active).toBe(false);
    });
  });

  describe("getFeatureManifest", () => {
    it("should return not exists when no manifest", () => {
      const result = runtimeExecutionService.getFeatureManifest("proj1");
      expect(result.exists).toBe(false);
    });
  });

  describe("markFeaturesByCode", () => {
    it("should return not exists when no manifest", () => {
      const result = runtimeExecutionService.markFeaturesByCode("proj1", "code");
      expect(result.exists).toBe(false);
    });
  });
});
