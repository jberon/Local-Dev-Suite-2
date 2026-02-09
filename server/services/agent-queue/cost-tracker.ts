import logger from "../../lib/logger";

interface CostEntry {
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

export class CostTracker {
  private entries: CostEntry[] = [];

  record(jobId: string, model: string, provider: string, tokensUsed: number): CostEntry {
    const inputTokens = Math.ceil(tokensUsed * 0.3);
    const outputTokens = tokensUsed - inputTokens;

    const rates = COST_PER_1K_TOKENS[model] || COST_PER_1K_TOKENS.default;
    const isLocal = provider === "lmstudio" || provider === "local" || model === "local-model";

    const estimatedCostUsd = isLocal ? 0 : (
      (inputTokens / 1000) * rates.input +
      (outputTokens / 1000) * rates.output
    );

    const entry: CostEntry = {
      jobId,
      model,
      provider,
      inputTokens,
      outputTokens,
      estimatedCostUsd: Math.round(estimatedCostUsd * 10000) / 10000,
      timestamp: Date.now(),
    };

    this.entries.push(entry);
    if (this.entries.length > 500) {
      this.entries = this.entries.slice(-500);
    }

    return entry;
  }

  getForJob(jobId: string): CostEntry | undefined {
    return this.entries.find(e => e.jobId === jobId);
  }

  getTotalCost(): number {
    return Math.round(this.entries.reduce((sum, e) => sum + e.estimatedCostUsd, 0) * 10000) / 10000;
  }

  getSummary(): { totalJobs: number; totalCostUsd: number; localJobs: number; cloudJobs: number; costByModel: Record<string, number> } {
    const totalJobs = this.entries.length;
    const totalCostUsd = this.getTotalCost();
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
