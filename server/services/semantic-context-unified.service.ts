import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";
import { semanticContextService } from "./semantic-context.service";
import { smartContextService, type ConversationMemory, type SemanticChunk, type SmartSummary } from "./smart-context.service";
import { twoPassContextService } from "./two-pass-context.service";
import type { Message } from "./context-pruning.service";

export type { ConversationMemory, SemanticChunk, SmartSummary };

class SemanticContextUnifiedService extends BaseService {
  private static instance: SemanticContextUnifiedService;
  static getInstance(): SemanticContextUnifiedService {
    if (!SemanticContextUnifiedService.instance) {
      SemanticContextUnifiedService.instance = new SemanticContextUnifiedService();
    }
    return SemanticContextUnifiedService.instance;
  }

  constructor() {
    super("SemanticContextUnifiedService");
  }

  destroy(): void {
    this.log("SemanticContextUnifiedService shut down");
  }

  async findRelevant(
    projectId: string,
    query: string,
    topK: number = 10
  ) {
    this.log("Finding relevant context", { projectId, topK });
    return semanticContextService.retrieve(projectId, query, topK);
  }

  rankContext(messages: Message[], query: string): SemanticChunk[] {
    this.log("Ranking context chunks", { messageCount: messages.length });
    const chunks = smartContextService.extractSemanticChunks(messages);
    const queryLower = query.toLowerCase();
    return chunks.filter(chunk => {
      const score = smartContextService.scoreRelevance(chunk.content, queryLower);
      return score > 0;
    }).sort((a, b) => {
      const scoreA = smartContextService.scoreRelevance(a.content, queryLower);
      const scoreB = smartContextService.scoreRelevance(b.content, queryLower);
      return scoreB - scoreA;
    });
  }

  twoPassOptimize(
    projectId: string,
    targetFile: string,
    userMessage: string,
    relatedFiles: Array<{ path: string; content: string }>,
    maxTokenBudget: number = 3000
  ) {
    this.log("Running two-pass optimization", { projectId, targetFile });
    return twoPassContextService.reduceContext(
      projectId,
      targetFile,
      userMessage,
      relatedFiles,
      maxTokenBudget
    );
  }
}

export const semanticContextUnifiedService = lazyService(() => SemanticContextUnifiedService.getInstance());
