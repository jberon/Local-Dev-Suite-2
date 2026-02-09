import { getErrorMessage } from "../../lib/errors";
import { BaseService } from "../../lib/base-service";
import { db } from "../../db";
import { agentCosts as costsTable } from "@shared/schema";

interface CostEntry {
  id: string;
  jobId: string;
  model: string;
  provider: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  timestamp: number;
}

const COST_PER_1K_TOKENS: Record<string, { input: number; output: number }> = {
  "gpt-4o": { input: 0.005, output: 0.015 },
  "gpt-4o-mini": { input: 0.00015, output: 0.0006 },
  "gpt-4-turbo": { input: 0.01, output: 0.03 },
  "gpt-3.5-turbo": { input: 0.0005, output: 0.0015 },
  "local-model": { input: 0, output: 0 },
  default: { input: 0.001, output: 0.003 },
};

export class CostTracker extends BaseService {
  private entries: CostEntry[] = [];
  private loaded = false;

  constructor() {
    super("CostTracker");
  }

  destroy(): void {
    this.entries = [];
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    try {
      if (!db) { this.loaded = true; return; }
      const rows = await db.select().from(costsTable);
      this.entries = rows.map(r => ({
        id: r.id,
        jobId: r.jobId,
        model: r.model,
        provider: r.provider,
        inputTokens: r.inputTokens,
        outputTokens: r.outputTokens,
        estimatedCostUsd: parseFloat(r.estimatedCostUsd),
        timestamp: r.timestamp,
      }));
      this.loaded = true;
      this.log("Cost entries loaded from database", { count: this.entries.length });
    } catch (err) {
      this.loaded = true;
      this.logWarn("Failed to load cost entries from database, will use in-memory only", { error: getErrorMessage(err) });
    }
  }

  async record(jobId: string, model: string, provider: string, tokensUsed: number): Promise<CostEntry> {
    await this.ensureLoaded();

    const inputTokens = Math.ceil(tokensUsed * 0.3);
    const outputTokens = tokensUsed - inputTokens;

    const rates = COST_PER_1K_TOKENS[model] || COST_PER_1K_TOKENS.default;
    const isLocal = provider === "lmstudio" || provider === "local" || model === "local-model";

    const estimatedCostUsd = isLocal ? 0 : (
      (inputTokens / 1000) * rates.input +
      (outputTokens / 1000) * rates.output
    );

    const entry: CostEntry = {
      id: `cost_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      jobId,
      model,
      provider,
      inputTokens,
      outputTokens,
      estimatedCostUsd: Math.round(estimatedCostUsd * 10000) / 10000,
      timestamp: Date.now(),
    };

    this.entries.push(entry);
    if (this.entries.length > 1000) {
      this.entries = this.entries.slice(-1000);
    }

    this.persistEntry(entry);
    return entry;
  }

  private persistEntry(entry: CostEntry): void {
    if (!db) return;
    db.insert(costsTable).values({
      id: entry.id,
      jobId: entry.jobId,
      model: entry.model,
      provider: entry.provider,
      inputTokens: entry.inputTokens,
      outputTokens: entry.outputTokens,
      estimatedCostUsd: String(entry.estimatedCostUsd),
      timestamp: entry.timestamp,
    }).catch(err =>
      this.logWarn("Failed to persist cost entry", { error: getErrorMessage(err) })
    );
  }

  async getForJob(jobId: string): Promise<CostEntry | undefined> {
    await this.ensureLoaded();
    return this.entries.find(e => e.jobId === jobId);
  }

  async getTotalCost(): Promise<number> {
    await this.ensureLoaded();
    return Math.round(this.entries.reduce((sum, e) => sum + e.estimatedCostUsd, 0) * 10000) / 10000;
  }

  async getSummary(): Promise<{ totalJobs: number; totalCostUsd: number; localJobs: number; cloudJobs: number; costByModel: Record<string, number> }> {
    await this.ensureLoaded();
    const totalJobs = this.entries.length;
    const totalCostUsd = await this.getTotalCost();
    const localJobs = this.entries.filter(e => e.estimatedCostUsd === 0).length;
    const cloudJobs = totalJobs - localJobs;

    const costByModel: Record<string, number> = {};
    for (const entry of this.entries) {
      costByModel[entry.model] = (costByModel[entry.model] || 0) + entry.estimatedCostUsd;
    }

    return { totalJobs, totalCostUsd, localJobs, cloudJobs, costByModel };
  }
}

export const costTracker = new CostTracker();
