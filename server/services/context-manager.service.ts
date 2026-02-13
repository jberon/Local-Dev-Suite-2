import { smartContextService } from "./smart-context.service";
import { semanticContextService } from "./semantic-context.service";
import { contextBudgetService } from "./context-budget.service";
import { contextPruningService } from "./context-pruning.service";
import { twoPassContextService } from "./two-pass-context.service";
import { autoContextInjectionService } from "./auto-context-injection.service";
import { lazyService } from "../lib/lazy-service";

export type { ConversationMemory, SemanticChunk, SmartSummary } from "./smart-context.service";
export type { TaskProfile, LocalModelAllocation, TokenUsageReport, ContextBudgetConfig, ContextSelection } from "./context-budget.service";
export type { Message, PruningResult, PruningConfig } from "./context-pruning.service";

export {
  smartContextService,
  semanticContextService,
  contextBudgetService,
  contextPruningService,
  twoPassContextService,
  autoContextInjectionService,
};

class ContextManagerService {
  private static instance: ContextManagerService;

  static getInstance(): ContextManagerService {
    if (!ContextManagerService.instance) {
      ContextManagerService.instance = new ContextManagerService();
    }
    return ContextManagerService.instance;
  }

  get smartContext() {
    return smartContextService;
  }

  get semanticContext() {
    return semanticContextService;
  }

  get budget() {
    return contextBudgetService;
  }

  get pruning() {
    return contextPruningService;
  }

  get twoPass() {
    return twoPassContextService;
  }

  get autoInjection() {
    return autoContextInjectionService;
  }

  buildContext(
    ...args: Parameters<typeof smartContextService.buildOptimizedContext>
  ) {
    return smartContextService.buildOptimizedContext(...args);
  }

  allocateBudget(
    ...args: Parameters<typeof contextBudgetService.calculateLocalModelAllocation>
  ) {
    return contextBudgetService.calculateLocalModelAllocation(...args);
  }

  pruneContext(
    ...args: Parameters<typeof contextPruningService.pruneContext>
  ) {
    return contextPruningService.pruneContext(...args);
  }

  reduceContext(
    ...args: Parameters<typeof twoPassContextService.reduceContext>
  ) {
    return twoPassContextService.reduceContext(...args);
  }

  injectContext(
    ...args: Parameters<typeof autoContextInjectionService.injectContext>
  ) {
    return autoContextInjectionService.injectContext(...args);
  }

  async searchSemantic(
    ...args: Parameters<typeof semanticContextService.retrieve>
  ) {
    return semanticContextService.retrieve(...args);
  }

  updateProjectMemory(
    ...args: Parameters<typeof smartContextService.updateProjectMemory>
  ) {
    return smartContextService.updateProjectMemory(...args);
  }

  getStats() {
    const pruningStats = contextPruningService.getEstimationStats();

    return {
      smartContext: {
        active: true,
      },
      semanticContext: {
        active: true,
      },
      contextBudget: {
        active: true,
      },
      contextPruning: {
        active: true,
        estimationStats: pruningStats,
      },
      twoPassContext: {
        active: true,
      },
      autoContextInjection: {
        active: true,
      },
    };
  }
}

export const contextManagerService = lazyService(() => ContextManagerService.getInstance());
