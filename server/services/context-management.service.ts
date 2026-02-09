import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";
import { autoContextInjectionService } from "./auto-context-injection.service";
import { contextBudgetService, type ContextBudgetConfig, type ContextSelection, type TaskProfile, type LocalModelAllocation, type TokenUsageReport } from "./context-budget.service";
import { contextPruningService, type Message, type PruningResult, type PruningConfig } from "./context-pruning.service";

export type { ContextBudgetConfig, ContextSelection, TaskProfile, LocalModelAllocation, TokenUsageReport };
export type { Message, PruningResult, PruningConfig };

class ContextManagementService extends BaseService {
  private static instance: ContextManagementService;
  static getInstance(): ContextManagementService {
    if (!ContextManagementService.instance) {
      ContextManagementService.instance = new ContextManagementService();
    }
    return ContextManagementService.instance;
  }

  constructor() {
    super("ContextManagementService");
  }

  destroy(): void {
    this.log("ContextManagementService shut down");
  }

  async allocateBudget(
    projectId: string,
    prompt: string,
    config: ContextBudgetConfig,
    chatHistory: string[] = []
  ): Promise<ContextSelection> {
    this.log("Allocating budget", { projectId, maxTokens: config.maxTokens });
    return contextBudgetService.calculateBudget(projectId, prompt, config, chatHistory);
  }

  injectContext(
    projectId: string,
    targetFile: string,
    files: Array<{ path: string; content: string }>,
    maxTokens?: number
  ) {
    this.log("Injecting context", { projectId, targetFile });
    return autoContextInjectionService.injectContext(projectId, targetFile, files, maxTokens);
  }

  async pruneContext(
    messages: Message[],
    config: Partial<PruningConfig> = {},
    summarizer?: (messages: Message[]) => Promise<string>
  ): Promise<PruningResult> {
    this.log("Pruning context", { messageCount: messages.length });
    return contextPruningService.pruneContext(messages, config, summarizer);
  }

  async optimizeContext(
    projectId: string,
    prompt: string,
    targetFile: string,
    files: Array<{ path: string; content: string }>,
    config: ContextBudgetConfig,
    chatHistory: string[] = []
  ): Promise<{ budget: ContextSelection; injection: ReturnType<typeof autoContextInjectionService.injectContext>; pruning: PruningResult | null }> {
    this.log("Running full context optimization", { projectId, targetFile });

    const budget = await this.allocateBudget(projectId, prompt, config, chatHistory);

    const injection = this.injectContext(projectId, targetFile, files, config.maxTokens);

    const allMessages: Message[] = chatHistory.map(content => ({
      role: "user" as const,
      content
    }));

    let pruning: PruningResult | null = null;
    if (contextPruningService.needsPruning(allMessages)) {
      pruning = await this.pruneContext(allMessages);
    }

    this.log("Context optimization complete", {
      projectId,
      budgetTokens: budget.totalTokens,
      injectedFiles: injection.injectedFiles.length,
      pruned: pruning !== null,
    });

    return { budget, injection, pruning };
  }
}

export const contextManagementService = lazyService(() => ContextManagementService.getInstance());
