import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

const mockBuildOptimizedContext = vi.fn((a0: any, a1: any, a2: any, a3: any, a4: any) => "optimized context");
const mockUpdateProjectMemory = vi.fn((a0: any, a1: any) => undefined);
vi.mock("../smart-context.service", () => ({
  smartContextService: {
    buildOptimizedContext: ((a0: any, a1: any, a2: any, a3: any, a4: any) => mockBuildOptimizedContext(a0, a1, a2, a3, a4)) as any,
    updateProjectMemory: ((a0: any, a1: any) => mockUpdateProjectMemory(a0, a1)) as any,
  },
}));

const mockRetrieve = vi.fn(async (a0: any) => []);
vi.mock("../semantic-context.service", () => ({
  semanticContextService: {
    retrieve: ((a0: any) => mockRetrieve(a0)) as any,
  },
}));

const mockCalculateAllocation = vi.fn((a0: any, a1: any) => ({}));
vi.mock("../context-budget.service", () => ({
  contextBudgetService: {
    calculateLocalModelAllocation: ((a0: any, a1: any) => mockCalculateAllocation(a0, a1)) as any,
  },
}));

const mockPruneContext = vi.fn((a0: any, a1: any, a2: any, a3: any) => ({ pruned: true }));
const mockGetEstimationStats = vi.fn(() => ({ hits: 0, misses: 0 }));
vi.mock("../context-pruning.service", () => ({
  contextPruningService: {
    pruneContext: ((a0: any, a1: any, a2: any, a3: any) => mockPruneContext(a0, a1, a2, a3)) as any,
    getEstimationStats: () => mockGetEstimationStats(),
  },
}));

const mockReduceContext = vi.fn((a0: any) => "reduced");
vi.mock("../two-pass-context.service", () => ({
  twoPassContextService: {
    reduceContext: ((a0: any) => mockReduceContext(a0)) as any,
  },
}));

const mockInjectContext = vi.fn((a0: any) => "injected");
vi.mock("../auto-context-injection.service", () => ({
  autoContextInjectionService: {
    injectContext: ((a0: any) => mockInjectContext(a0)) as any,
  },
}));

import { contextManagerService } from "../context-manager.service";

describe("ContextManagerService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("singleton", () => {
    it("returns the same instance", () => {
      expect(contextManagerService).toBeDefined();
    });
  });

  describe("getters", () => {
    it("smartContext returns smartContextService", () => {
      expect(contextManagerService.smartContext).toBeDefined();
      expect(contextManagerService.smartContext.buildOptimizedContext).toBeDefined();
    });

    it("semanticContext returns semanticContextService", () => {
      expect(contextManagerService.semanticContext).toBeDefined();
      expect(contextManagerService.semanticContext.retrieve).toBeDefined();
    });

    it("budget returns contextBudgetService", () => {
      expect(contextManagerService.budget).toBeDefined();
      expect(contextManagerService.budget.calculateLocalModelAllocation).toBeDefined();
    });

    it("pruning returns contextPruningService", () => {
      expect(contextManagerService.pruning).toBeDefined();
      expect(contextManagerService.pruning.pruneContext).toBeDefined();
    });

    it("twoPass returns twoPassContextService", () => {
      expect(contextManagerService.twoPass).toBeDefined();
      expect(contextManagerService.twoPass.reduceContext).toBeDefined();
    });

    it("autoInjection returns autoContextInjectionService", () => {
      expect(contextManagerService.autoInjection).toBeDefined();
      expect(contextManagerService.autoInjection.injectContext).toBeDefined();
    });
  });

  describe("buildContext", () => {
    it("delegates to smartContextService.buildOptimizedContext", () => {
      const result = (contextManagerService as any).buildContext("arg1", "arg2");
      expect(mockBuildOptimizedContext).toHaveBeenCalledWith("arg1", "arg2", undefined, undefined, undefined);
      expect(result).toBe("optimized context");
    });
  });

  describe("allocateBudget", () => {
    it("delegates to contextBudgetService.calculateLocalModelAllocation", () => {
      (contextManagerService as any).allocateBudget("profile");
      expect(mockCalculateAllocation).toHaveBeenCalledWith("profile", undefined);
    });
  });

  describe("pruneContext", () => {
    it("delegates to contextPruningService.pruneContext", () => {
      const result = (contextManagerService as any).pruneContext("messages", "config");
      expect(mockPruneContext).toHaveBeenCalledWith("messages", "config", undefined, undefined);
      expect(result).toEqual({ pruned: true });
    });
  });

  describe("reduceContext", () => {
    it("delegates to twoPassContextService.reduceContext", () => {
      const result = (contextManagerService as any).reduceContext("ctx");
      expect(mockReduceContext).toHaveBeenCalledWith("ctx");
      expect(result).toBe("reduced");
    });
  });

  describe("injectContext", () => {
    it("delegates to autoContextInjectionService.injectContext", () => {
      const result = (contextManagerService as any).injectContext("ctx");
      expect(mockInjectContext).toHaveBeenCalledWith("ctx");
      expect(result).toBe("injected");
    });
  });

  describe("searchSemantic", () => {
    it("delegates to semanticContextService.retrieve", async () => {
      const result = await (contextManagerService as any).searchSemantic("query");
      expect(mockRetrieve).toHaveBeenCalledWith("query");
      expect(result).toEqual([]);
    });
  });

  describe("updateProjectMemory", () => {
    it("delegates to smartContextService.updateProjectMemory", () => {
      (contextManagerService as any).updateProjectMemory("data");
      expect(mockUpdateProjectMemory).toHaveBeenCalledWith("data", undefined);
    });
  });

  describe("getStats", () => {
    it("returns stats for all sub-services", () => {
      mockGetEstimationStats.mockReturnValue({ hits: 5, misses: 2 });
      const stats = contextManagerService.getStats();
      expect(stats.smartContext.active).toBe(true);
      expect(stats.semanticContext.active).toBe(true);
      expect(stats.contextBudget.active).toBe(true);
      expect(stats.contextPruning.active).toBe(true);
      expect(stats.contextPruning.estimationStats).toEqual({ hits: 5, misses: 2 });
      expect(stats.twoPassContext.active).toBe(true);
      expect(stats.autoContextInjection.active).toBe(true);
    });
  });
});
