import { BaseService, ManagedMap } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";
import { db } from "../db";
import { performanceOutcomes as perfTable } from "@shared/schema";

export interface ModelOutcome {
  model: string;
  role: "planner" | "builder" | "reviewer" | "any";
  success: boolean;
  completionTimeMs: number;
  tokensUsed: number;
  errorMessage?: string;
  promptCategory?: string;
  timestamp: number;
}

export interface ModelPerformanceStats {
  model: string;
  totalOutcomes: number;
  successCount: number;
  failureCount: number;
  successRate: number;
  avgCompletionTimeMs: number;
  avgTokensUsed: number;
  errorRate: number;
  lastUsedAt: number;
  recentTrend: "improving" | "stable" | "declining";
}

const MAX_ENTRIES_PER_MODEL = 100;

class PerformanceModelRoutingService extends BaseService {
  private static instance: PerformanceModelRoutingService;
  private outcomes!: ManagedMap<string, ModelOutcome[]>;

  private constructor() {
    super("PerformanceModelRouting");
    this.outcomes = this.createManagedMap<string, ModelOutcome[]>({ maxSize: 200, strategy: "lru" });
  }

  static getInstance(): PerformanceModelRoutingService {
    if (!PerformanceModelRoutingService.instance) {
      PerformanceModelRoutingService.instance = new PerformanceModelRoutingService();
    }
    return PerformanceModelRoutingService.instance;
  }

  destroy(): void {
    this.outcomes.clear();
    this.log("PerformanceModelRouting destroyed");
  }

  recordOutcome(outcome: ModelOutcome): void {
    const entries = this.outcomes.get(outcome.model) || [];
    entries.push(outcome);

    if (entries.length > MAX_ENTRIES_PER_MODEL) {
      entries.splice(0, entries.length - MAX_ENTRIES_PER_MODEL);
    }

    this.outcomes.set(outcome.model, entries);

    this.saveOutcome(outcome).catch(err =>
      this.log("Background save failed for performance outcome", { error: err instanceof Error ? err.message : String(err) })
    );

    this.log("Outcome recorded", {
      model: outcome.model,
      success: outcome.success,
      completionTimeMs: outcome.completionTimeMs,
      tokensUsed: outcome.tokensUsed,
      totalEntries: entries.length,
    });
  }

  recordSuccess(
    model: string,
    role: "planner" | "builder" | "reviewer" | "any",
    completionTimeMs: number,
    tokensUsed: number,
    promptCategory?: string
  ): void {
    this.recordOutcome({
      model,
      role,
      success: true,
      completionTimeMs,
      tokensUsed,
      promptCategory,
      timestamp: Date.now(),
    });
  }

  recordFailure(
    model: string,
    role: "planner" | "builder" | "reviewer" | "any",
    completionTimeMs: number,
    tokensUsed: number,
    errorMessage: string,
    promptCategory?: string
  ): void {
    this.recordOutcome({
      model,
      role,
      success: false,
      completionTimeMs,
      tokensUsed,
      errorMessage,
      promptCategory,
      timestamp: Date.now(),
    });
  }

  getModelStats(model: string): ModelPerformanceStats | null {
    const entries = this.outcomes.get(model);
    if (!entries || entries.length === 0) return null;

    const successCount = entries.filter(e => e.success).length;
    const failureCount = entries.length - successCount;
    const successRate = successCount / entries.length;
    const errorRate = failureCount / entries.length;

    const totalTime = entries.reduce((sum, e) => sum + e.completionTimeMs, 0);
    const avgCompletionTimeMs = Math.round(totalTime / entries.length);

    const totalTokens = entries.reduce((sum, e) => sum + e.tokensUsed, 0);
    const avgTokensUsed = Math.round(totalTokens / entries.length);

    const lastUsedAt = Math.max(...entries.map(e => e.timestamp));

    const recentTrend = this.calculateTrend(entries);

    return {
      model,
      totalOutcomes: entries.length,
      successCount,
      failureCount,
      successRate,
      avgCompletionTimeMs,
      avgTokensUsed,
      errorRate,
      lastUsedAt,
      recentTrend,
    };
  }

  getAllStats(): ModelPerformanceStats[] {
    const stats: ModelPerformanceStats[] = [];
    for (const model of Array.from(this.outcomes.keys())) {
      const s = this.getModelStats(model);
      if (s) stats.push(s);
    }
    return stats.sort((a, b) => b.successRate - a.successRate);
  }

  getBestModel(
    role: "planner" | "builder" | "reviewer" | "any",
    prompt?: string
  ): string | null {
    const allStats = this.getAllStats();
    if (allStats.length === 0) return null;

    const MIN_SAMPLE_SIZE = 5;

    const candidates = allStats.filter(s => {
      if (s.totalOutcomes < MIN_SAMPLE_SIZE) return false;
      const entries = this.outcomes.get(s.model) || [];
      if (role === "any") return true;
      return entries.some(e => e.role === role || e.role === "any");
    });

    if (candidates.length === 0) return null;

    const promptCategory = prompt ? this.classifyPrompt(prompt) : undefined;

    const scored = candidates.map(stats => {
      let score = 0;

      score += stats.successRate * 40;

      const maxTime = Math.max(...candidates.map(c => c.avgCompletionTimeMs), 1);
      score += (1 - stats.avgCompletionTimeMs / maxTime) * 25;

      const maxTokens = Math.max(...candidates.map(c => c.avgTokensUsed), 1);
      score += (1 - stats.avgTokensUsed / maxTokens) * 15;

      score += (1 - stats.errorRate) * 10;

      if (stats.recentTrend === "improving") score += 5;
      else if (stats.recentTrend === "declining") score -= 5;

      if (promptCategory) {
        const entries = this.outcomes.get(stats.model) || [];
        const categoryEntries = entries.filter(e => e.promptCategory === promptCategory);
        if (categoryEntries.length > 0) {
          const categorySuccess = categoryEntries.filter(e => e.success).length / categoryEntries.length;
          score += categorySuccess * 5;
        }
      }

      return { model: stats.model, score };
    });

    scored.sort((a, b) => b.score - a.score);

    this.log("Best model selected", {
      role,
      promptCategory,
      selectedModel: scored[0].model,
      score: Math.round(scored[0].score * 100) / 100,
      candidateCount: scored.length,
    });

    return scored[0].model;
  }

  private classifyPrompt(prompt: string): string {
    const lower = prompt.toLowerCase();
    const categories: Record<string, string[]> = {
      ui: ["ui", "component", "button", "layout", "page", "form", "modal", "dialog"],
      api: ["api", "endpoint", "rest", "fetch", "request", "server", "route"],
      database: ["database", "db", "sql", "schema", "migration", "query", "table"],
      auth: ["auth", "login", "signup", "password", "token", "session"],
      testing: ["test", "spec", "jest", "vitest", "coverage"],
      deployment: ["deploy", "docker", "build", "production", "ci"],
      styling: ["style", "css", "tailwind", "theme", "responsive", "animation"],
    };

    let bestCategory = "general";
    let bestScore = 0;

    for (const [category, keywords] of Object.entries(categories)) {
      let score = 0;
      for (const keyword of keywords) {
        if (lower.includes(keyword)) score++;
      }
      if (score > bestScore) {
        bestScore = score;
        bestCategory = category;
      }
    }

    return bestCategory;
  }

  private calculateTrend(entries: ModelOutcome[]): "improving" | "stable" | "declining" {
    if (entries.length < 6) return "stable";

    const midpoint = Math.floor(entries.length / 2);
    const firstHalf = entries.slice(0, midpoint);
    const secondHalf = entries.slice(midpoint);

    const firstSuccessRate = firstHalf.filter(e => e.success).length / firstHalf.length;
    const secondSuccessRate = secondHalf.filter(e => e.success).length / secondHalf.length;

    const diff = secondSuccessRate - firstSuccessRate;

    if (diff > 0.1) return "improving";
    if (diff < -0.1) return "declining";
    return "stable";
  }

  getTrackedModels(): string[] {
    return Array.from(this.outcomes.keys());
  }

  clearModelHistory(model: string): void {
    this.outcomes.delete(model);
    this.log("Model history cleared", { model });
  }

  clearAllHistory(): void {
    this.outcomes.clear();
    this.log("All performance history cleared");
  }

  async saveOutcome(outcome: ModelOutcome): Promise<void> {
    try {
      if (!db) return;
      const id = `po_${outcome.timestamp}_${Math.random().toString(36).slice(2, 8)}`;
      await db.insert(perfTable).values({
        id,
        model: outcome.model,
        role: outcome.role,
        success: outcome.success,
        completionTimeMs: outcome.completionTimeMs,
        tokensUsed: outcome.tokensUsed,
        errorMessage: outcome.errorMessage || null,
        promptCategory: outcome.promptCategory || null,
        timestamp: outcome.timestamp,
      }).onConflictDoNothing();
    } catch (err) {
      this.log("Failed to persist performance outcome", { error: err instanceof Error ? err.message : String(err) });
    }
  }

  async loadFromDb(): Promise<void> {
    try {
      if (!db) return;
      const rows = await db.select().from(perfTable);
      for (const row of rows) {
        const outcome: ModelOutcome = {
          model: row.model,
          role: row.role as ModelOutcome["role"],
          success: row.success,
          completionTimeMs: row.completionTimeMs,
          tokensUsed: row.tokensUsed,
          errorMessage: row.errorMessage || undefined,
          promptCategory: row.promptCategory || undefined,
          timestamp: row.timestamp,
        };
        const entries = this.outcomes.get(row.model) || [];
        entries.push(outcome);
        if (entries.length > MAX_ENTRIES_PER_MODEL) {
          entries.splice(0, entries.length - MAX_ENTRIES_PER_MODEL);
        }
        this.outcomes.set(row.model, entries);
      }
      this.log("Performance outcomes loaded from database", { count: rows.length });
    } catch (err) {
      this.log("Failed to load performance outcomes", { error: err instanceof Error ? err.message : String(err) });
    }
  }
}

export const performanceModelRouting = lazyService(() => PerformanceModelRoutingService.getInstance());
