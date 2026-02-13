import { getErrorMessage } from "../lib/errors";
import { BaseService, ManagedMap } from "../lib/base-service";
import logger from "../lib/logger";
import { db } from "../db";
import { agentFeedback as fbTable } from "@shared/schema";
import { desc } from "drizzle-orm";
import { lazyService } from "../lib/lazy-service";

interface FeedbackEntry {
  id: string;
  projectId: string;
  generationId: string;
  rating: "positive" | "negative" | "neutral";
  originalPrompt: string;
  generatedCode: string;
  userComment?: string;
  timestamp: number;
  categories: string[];
  resolved: boolean;
}

interface PromptRefinement {
  trigger: string;
  refinement: string;
  confidence: number;
  successRate: number;
  appliedCount: number;
}

interface FeedbackStats {
  totalFeedback: number;
  positiveRate: number;
  negativeRate: number;
  commonIssues: Array<{ issue: string; count: number }>;
  improvementTrend: "improving" | "stable" | "declining";
  refinementsApplied: number;
}

interface GenerationContext {
  prompt: string;
  model: string;
  temperature: number;
  features: string[];
}

interface WeightEntry {
  positive: number;
  negative: number;
  total: number;
  weight: number;
}

interface AdjustedWeights {
  templateWeights: Record<string, number>;
  modelWeights: Record<string, number>;
}

class FeedbackLoopService extends BaseService {
  private static instance: FeedbackLoopService;
  private readonly MAX_FEEDBACK_PER_PROJECT = 200;
  private readonly MAX_ISSUE_PATTERNS = 500;
  private readonly WEIGHT_CACHE_TTL = 5 * 60 * 1000;
  private readonly DEFAULT_WEIGHT = 1.0;
  private readonly MIN_WEIGHT = 0.1;
  private readonly MAX_WEIGHT = 3.0;
  private feedback: ManagedMap<string, FeedbackEntry[]>;
  private refinements: PromptRefinement[] = [];
  private issuePatterns: ManagedMap<string, number>;
  private templateWeightCache!: ManagedMap<string, WeightEntry>;
  private modelWeightCache!: ManagedMap<string, WeightEntry>;
  private lastDbSync: number = 0;

  private constructor() {
    super("FeedbackLoopService");
    this.feedback = this.createManagedMap<string, FeedbackEntry[]>({ maxSize: 500, strategy: "lru" });
    this.issuePatterns = this.createManagedMap<string, number>({ maxSize: 500, strategy: "lru" });
    this.templateWeightCache = this.createManagedMap<string, WeightEntry>({ maxSize: 500, strategy: "lru" });
    this.modelWeightCache = this.createManagedMap<string, WeightEntry>({ maxSize: 500, strategy: "lru" });
    this.initializeDefaultRefinements();
    this.syncFromDb();
  }

  static getInstance(): FeedbackLoopService {
    if (!FeedbackLoopService.instance) {
      FeedbackLoopService.instance = new FeedbackLoopService();
    }
    return FeedbackLoopService.instance;
  }

  async getAdjustedWeights(): Promise<AdjustedWeights> {
    if (Date.now() - this.lastDbSync > this.WEIGHT_CACHE_TTL) {
      await this.syncFromDb();
    }

    const templateWeights: Record<string, number> = {};
    for (const [key, entry] of Array.from(this.templateWeightCache.entries())) {
      templateWeights[key] = entry.weight;
    }

    const modelWeights: Record<string, number> = {};
    for (const [key, entry] of Array.from(this.modelWeightCache.entries())) {
      modelWeights[key] = entry.weight;
    }

    this.log("Adjusted weights retrieved", {
      templateCount: Object.keys(templateWeights).length,
      modelCount: Object.keys(modelWeights).length,
    });

    return { templateWeights, modelWeights };
  }

  async processFeedback(feedback: {
    jobId: string;
    rating: string;
    modelUsed?: string;
    templateUsed?: string;
  }): Promise<void> {
    const isPositive = feedback.rating === "positive";

    if (feedback.templateUsed) {
      this.updateWeight(this.templateWeightCache, feedback.templateUsed, isPositive);
    }

    if (feedback.modelUsed) {
      this.updateWeight(this.modelWeightCache, feedback.modelUsed, isPositive);
    }

    this.log("Feedback processed for weight adjustment", {
      jobId: feedback.jobId,
      rating: feedback.rating,
      modelUsed: feedback.modelUsed ?? "unknown",
      templateUsed: feedback.templateUsed ?? "unknown",
      modelWeight: feedback.modelUsed ? this.modelWeightCache.get(feedback.modelUsed)?.weight : undefined,
      templateWeight: feedback.templateUsed ? this.templateWeightCache.get(feedback.templateUsed)?.weight : undefined,
    });
  }

  private updateWeight(cache: ManagedMap<string, WeightEntry>, key: string, isPositive: boolean): void {
    const existing = cache.get(key) || { positive: 0, negative: 0, total: 0, weight: this.DEFAULT_WEIGHT };
    existing.total++;
    if (isPositive) {
      existing.positive++;
    } else {
      existing.negative++;
    }
    const successRate = existing.total > 0 ? existing.positive / existing.total : 0.5;
    existing.weight = Math.max(
      this.MIN_WEIGHT,
      Math.min(this.MAX_WEIGHT, this.DEFAULT_WEIGHT + (successRate - 0.5) * 2)
    );
    cache.set(key, existing);
  }

  private async syncFromDb(): Promise<void> {
    try {
      if (!db) {
        this.lastDbSync = Date.now();
        return;
      }
      const rows = await db
        .select()
        .from(fbTable)
        .orderBy(desc(fbTable.createdAt))
        .limit(500);

      const tempTemplateMap = new Map<string, WeightEntry>();
      const tempModelMap = new Map<string, WeightEntry>();

      for (const row of rows) {
        const isPositive = row.rating === "positive";
        const comment = row.comment ?? "";

        const modelMatch = comment.match(/\[model:([^\]]+)\]/);
        const templateMatch = comment.match(/\[template:([^\]]+)\]/);

        if (modelMatch) {
          const model = modelMatch[1];
          const entry = tempModelMap.get(model) || { positive: 0, negative: 0, total: 0, weight: this.DEFAULT_WEIGHT };
          entry.total++;
          if (isPositive) entry.positive++;
          else entry.negative++;
          tempModelMap.set(model, entry);
        }

        if (templateMatch) {
          const template = templateMatch[1];
          const entry = tempTemplateMap.get(template) || { positive: 0, negative: 0, total: 0, weight: this.DEFAULT_WEIGHT };
          entry.total++;
          if (isPositive) entry.positive++;
          else entry.negative++;
          tempTemplateMap.set(template, entry);
        }
      }

      for (const [key, entry] of Array.from(tempModelMap.entries())) {
        const successRate = entry.total > 0 ? entry.positive / entry.total : 0.5;
        entry.weight = Math.max(this.MIN_WEIGHT, Math.min(this.MAX_WEIGHT, this.DEFAULT_WEIGHT + (successRate - 0.5) * 2));
        if (!this.modelWeightCache.has(key)) {
          this.modelWeightCache.set(key, entry);
        }
      }

      for (const [key, entry] of Array.from(tempTemplateMap.entries())) {
        const successRate = entry.total > 0 ? entry.positive / entry.total : 0.5;
        entry.weight = Math.max(this.MIN_WEIGHT, Math.min(this.MAX_WEIGHT, this.DEFAULT_WEIGHT + (successRate - 0.5) * 2));
        if (!this.templateWeightCache.has(key)) {
          this.templateWeightCache.set(key, entry);
        }
      }

      this.lastDbSync = Date.now();
      this.log("Weights synced from database", {
        modelEntries: tempModelMap.size,
        templateEntries: tempTemplateMap.size,
        totalRows: rows.length,
      });
    } catch (err) {
      this.lastDbSync = Date.now();
      logger.warn("Failed to sync feedback weights from database", {
        error: getErrorMessage(err),
      });
    }
  }

  getWeightDetails(): {
    templateWeights: Record<string, { weight: number; positive: number; negative: number; total: number }>;
    modelWeights: Record<string, { weight: number; positive: number; negative: number; total: number }>;
    lastSyncedAt: number;
    cacheTtlMs: number;
  } {
    const templateWeights: Record<string, { weight: number; positive: number; negative: number; total: number }> = {};
    for (const [key, entry] of Array.from(this.templateWeightCache.entries())) {
      templateWeights[key] = { weight: entry.weight, positive: entry.positive, negative: entry.negative, total: entry.total };
    }

    const modelWeights: Record<string, { weight: number; positive: number; negative: number; total: number }> = {};
    for (const [key, entry] of Array.from(this.modelWeightCache.entries())) {
      modelWeights[key] = { weight: entry.weight, positive: entry.positive, negative: entry.negative, total: entry.total };
    }

    return { templateWeights, modelWeights, lastSyncedAt: this.lastDbSync, cacheTtlMs: this.WEIGHT_CACHE_TTL };
  }

  private initializeDefaultRefinements(): void {
    this.refinements = [
      {
        trigger: "type error",
        refinement: "Ensure all TypeScript types are properly defined. Use explicit type annotations.",
        confidence: 0.8,
        successRate: 0.75,
        appliedCount: 0
      },
      {
        trigger: "missing import",
        refinement: "Include all necessary imports at the top of the file.",
        confidence: 0.9,
        successRate: 0.85,
        appliedCount: 0
      },
      {
        trigger: "undefined variable",
        refinement: "Define all variables before use. Check for typos in variable names.",
        confidence: 0.85,
        successRate: 0.8,
        appliedCount: 0
      },
      {
        trigger: "styling issue",
        refinement: "Use consistent styling approach. Apply Tailwind classes for styling.",
        confidence: 0.7,
        successRate: 0.65,
        appliedCount: 0
      },
      {
        trigger: "accessibility",
        refinement: "Include alt text for images, aria labels for buttons, and proper heading structure.",
        confidence: 0.8,
        successRate: 0.7,
        appliedCount: 0
      },
      {
        trigger: "performance",
        refinement: "Use React.memo for expensive components. Implement useMemo/useCallback where appropriate.",
        confidence: 0.75,
        successRate: 0.6,
        appliedCount: 0
      }
    ];
  }

  recordFeedback(
    projectId: string,
    generationId: string,
    rating: "positive" | "negative" | "neutral",
    originalPrompt: string,
    generatedCode: string,
    userComment?: string
  ): FeedbackEntry {
    const categories = this.categorizeIssues(userComment || "", generatedCode);
    
    const entry: FeedbackEntry = {
      id: `fb_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      projectId,
      generationId,
      rating,
      originalPrompt,
      generatedCode,
      userComment,
      timestamp: Date.now(),
      categories,
      resolved: false
    };

    const projectFeedback = this.feedback.get(projectId) || [];
    projectFeedback.push(entry);
    this.feedback.set(projectId, projectFeedback);
    this.evictFeedbackIfNeeded(projectId);

    if (rating === "negative") {
      this.learnFromNegativeFeedback(entry);
    }

    this.log("Feedback recorded", { projectId, generationId, rating, categories });
    return entry;
  }

  private categorizeIssues(comment: string, code: string): string[] {
    const categories: string[] = [];
    const lowerComment = comment.toLowerCase();
    const lowerCode = code.toLowerCase();

    if (lowerComment.includes("type") || lowerComment.includes("typescript")) {
      categories.push("type-issues");
    }
    if (lowerComment.includes("import") || lowerComment.includes("undefined")) {
      categories.push("import-issues");
    }
    if (lowerComment.includes("style") || lowerComment.includes("css") || lowerComment.includes("tailwind")) {
      categories.push("styling-issues");
    }
    if (lowerComment.includes("slow") || lowerComment.includes("performance")) {
      categories.push("performance-issues");
    }
    if (lowerComment.includes("accessible") || lowerComment.includes("a11y")) {
      categories.push("accessibility-issues");
    }
    if (lowerComment.includes("wrong") || lowerComment.includes("incorrect")) {
      categories.push("logic-issues");
    }
    if (lowerComment.includes("incomplete") || lowerComment.includes("missing")) {
      categories.push("incomplete-generation");
    }

    if (categories.length === 0) {
      categories.push("general");
    }

    return categories;
  }

  private learnFromNegativeFeedback(entry: FeedbackEntry): void {
    for (const category of entry.categories) {
      const count = this.issuePatterns.get(category) || 0;
      this.issuePatterns.set(category, count + 1);
      this.evictIssuePatternsIfNeeded();

      const relevantRefinement = this.refinements.find(r => 
        entry.userComment?.toLowerCase().includes(r.trigger) ||
        category.includes(r.trigger.split(" ")[0])
      );

      if (relevantRefinement) {
        relevantRefinement.appliedCount++;
        if (entry.resolved) {
          relevantRefinement.successRate = 
            (relevantRefinement.successRate * (relevantRefinement.appliedCount - 1) + 1) / 
            relevantRefinement.appliedCount;
        }
      }
    }
  }

  refinePrompt(prompt: string, context: GenerationContext): string {
    const projectFeedback = Array.from(this.feedback.values()).flat();
    const recentNegative = projectFeedback
      .filter(f => f.rating === "negative" && Date.now() - f.timestamp < 7 * 24 * 60 * 60 * 1000)
      .slice(-10);

    if (recentNegative.length === 0) {
      return prompt;
    }

    const commonCategories = new Map<string, number>();
    for (const fb of recentNegative) {
      for (const cat of fb.categories) {
        commonCategories.set(cat, (commonCategories.get(cat) || 0) + 1);
      }
    }

    const topIssues = Array.from(commonCategories.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([cat]) => cat);

    const applicableRefinements = this.refinements
      .filter(r => topIssues.some(issue => issue.includes(r.trigger.split(" ")[0])))
      .filter(r => r.confidence > 0.6)
      .sort((a, b) => b.successRate - a.successRate)
      .slice(0, 3);

    if (applicableRefinements.length === 0) {
      return prompt;
    }

    const refinementText = applicableRefinements
      .map(r => r.refinement)
      .join(" ");

    this.log("Prompt refined based on feedback", { 
      refinementsApplied: applicableRefinements.length,
      topIssues 
    });

    return `${prompt}\n\nIMPORTANT: ${refinementText}`;
  }

  getStats(projectId?: string): FeedbackStats {
    const allFeedback = projectId 
      ? this.feedback.get(projectId) || []
      : Array.from(this.feedback.values()).flat();

    const total = allFeedback.length;
    const positive = allFeedback.filter(f => f.rating === "positive").length;
    const negative = allFeedback.filter(f => f.rating === "negative").length;

    const issueCounts = Array.from(this.issuePatterns.entries())
      .map(([issue, count]) => ({ issue, count }))
      .sort((a, b) => b.count - a.count);

    const recentFeedback = allFeedback.slice(-20);
    const olderFeedback = allFeedback.slice(-40, -20);
    
    let trend: "improving" | "stable" | "declining" = "stable";
    if (recentFeedback.length >= 5 && olderFeedback.length >= 5) {
      const recentPositiveRate = recentFeedback.filter(f => f.rating === "positive").length / recentFeedback.length;
      const olderPositiveRate = olderFeedback.filter(f => f.rating === "positive").length / olderFeedback.length;
      
      if (recentPositiveRate > olderPositiveRate + 0.1) trend = "improving";
      else if (recentPositiveRate < olderPositiveRate - 0.1) trend = "declining";
    }

    return {
      totalFeedback: total,
      positiveRate: total > 0 ? positive / total : 0,
      negativeRate: total > 0 ? negative / total : 0,
      commonIssues: issueCounts.slice(0, 10),
      improvementTrend: trend,
      refinementsApplied: this.refinements.reduce((sum, r) => sum + r.appliedCount, 0)
    };
  }

  markResolved(feedbackId: string): boolean {
    for (const [projectId, entries] of Array.from(this.feedback.entries())) {
      const entry = entries.find(e => e.id === feedbackId);
      if (entry) {
        entry.resolved = true;
        this.learnFromNegativeFeedback(entry);
        this.log("Feedback marked as resolved", { feedbackId, projectId });
        return true;
      }
    }
    return false;
  }

  addCustomRefinement(trigger: string, refinement: string): void {
    this.refinements.push({
      trigger,
      refinement,
      confidence: 0.5,
      successRate: 0,
      appliedCount: 0
    });
    this.log("Custom refinement added", { trigger });
  }

  private evictFeedbackIfNeeded(projectId: string): void {
    const entries = this.feedback.get(projectId);
    if (entries && entries.length > this.MAX_FEEDBACK_PER_PROJECT) {
      this.feedback.set(projectId, entries.slice(-this.MAX_FEEDBACK_PER_PROJECT));
    }
  }

  private evictIssuePatternsIfNeeded(): void {
    if (this.issuePatterns.size > this.MAX_ISSUE_PATTERNS) {
      const sorted = Array.from(this.issuePatterns.entries())
        .sort((a, b) => a[1] - b[1]);
      const toRemove = sorted.slice(0, this.issuePatterns.size - this.MAX_ISSUE_PATTERNS);
      for (const [key] of toRemove) {
        this.issuePatterns.delete(key);
      }
    }
  }

  destroy(): void {
    this.feedback.clear();
    this.issuePatterns.clear();
    this.refinements = [];
    this.templateWeightCache.clear();
    this.modelWeightCache.clear();
    this.log("FeedbackLoopService shut down");
  }

  clearFeedback(projectId: string): void {
    this.feedback.delete(projectId);
    this.log("Feedback cleared", { projectId });
  }
}

export const feedbackLoopService = lazyService(() => FeedbackLoopService.getInstance());
