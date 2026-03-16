import { BaseService } from "../lib/base-service";

interface OutcomeData {
  model: string;
  taskType: string;
  tier: string;
  qualityScore: number;
  testsPassed: boolean | null;
  userAccepted: boolean | null;
  durationMs: number;
  tokensUsed: number;
  errorCount: number;
  refinementsNeeded: number;
}

interface LeaderboardEntry {
  model: string;
  taskType: string;
  tier: string;
  score: number;
  sampleCount: number;
  confidence: number;
  avgQualityScore: number;
  avgDurationMs: number;
  successRate: number;
}

class OutcomeLearningService extends BaseService {
  private static instance: OutcomeLearningService;
  private outcomes: Map<string, OutcomeData[]> = new Map();

  private constructor() {
    super("OutcomeLearningService");
  }

  static getInstance(): OutcomeLearningService {
    if (!OutcomeLearningService.instance) {
      OutcomeLearningService.instance = new OutcomeLearningService();
    }
    return OutcomeLearningService.instance;
  }

  destroy(): void {
    this.outcomes.clear();
  }

  private key(model: string, taskType: string): string {
    return `${model}::${taskType}`;
  }

  private computeScore(outcomes: OutcomeData[]): number {
    if (outcomes.length === 0) return 0;
    const avgQuality = outcomes.reduce((s, o) => s + o.qualityScore, 0) / outcomes.length;
    const passRate =
      outcomes.filter((o) => o.testsPassed === true).length / outcomes.length;
    const acceptRate =
      outcomes.filter((o) => o.userAccepted === true).length / outcomes.length;
    const avgErrors = outcomes.reduce((s, o) => s + o.errorCount, 0) / outcomes.length;
    const errorPenalty = Math.min(avgErrors * 5, 30);

    return Math.max(0, avgQuality * 0.4 + passRate * 30 + acceptRate * 30 - errorPenalty);
  }

  recordOutcome(data: OutcomeData): void {
    const k = this.key(data.model, data.taskType);
    const existing = this.outcomes.get(k) || [];
    existing.push(data);
    this.outcomes.set(k, existing);
  }

  getLeaderboard(): LeaderboardEntry[] {
    const entries: LeaderboardEntry[] = [];

    for (const [k, outcomes] of this.outcomes) {
      const [model, taskType] = k.split("::");
      const sampleCount = outcomes.length;
      const score = this.computeScore(outcomes);
      const avgQualityScore =
        outcomes.reduce((s, o) => s + o.qualityScore, 0) / sampleCount;
      const avgDurationMs =
        outcomes.reduce((s, o) => s + o.durationMs, 0) / sampleCount;
      const successRate =
        outcomes.filter((o) => o.testsPassed === true && o.userAccepted === true).length /
        sampleCount;

      entries.push({
        model,
        taskType,
        tier: outcomes[0].tier,
        score,
        sampleCount,
        confidence: Math.min(sampleCount / 10, 1),
        avgQualityScore,
        avgDurationMs,
        successRate,
      });
    }

    entries.sort((a, b) => b.score - a.score);
    return entries;
  }

  getBestModel(
    taskType: string,
    candidates: string[]
  ): { model: string; score: number } | null {
    let best: { model: string; score: number } | null = null;

    for (const model of candidates) {
      const k = this.key(model, taskType);
      const outcomes = this.outcomes.get(k);
      if (!outcomes || outcomes.length === 0) continue;

      const score = this.computeScore(outcomes);
      if (!best || score > best.score) {
        best = { model, score };
      }
    }

    return best;
  }

  getModelRecommendation(
    taskType: string,
    currentTier: string
  ): {
    shouldUpgrade: boolean;
    shouldDowngrade: boolean;
    reason: string;
  } {
    const relevant: OutcomeData[] = [];
    for (const [k, outcomes] of this.outcomes) {
      if (k.endsWith(`::${taskType}`)) {
        relevant.push(...outcomes);
      }
    }

    if (relevant.length < 5) {
      return { shouldUpgrade: false, shouldDowngrade: false, reason: "Insufficient data" };
    }

    const tierOutcomes = relevant.filter((o) => o.tier === currentTier);
    if (tierOutcomes.length === 0) {
      return { shouldUpgrade: false, shouldDowngrade: false, reason: "No data for current tier" };
    }

    const avgQuality =
      tierOutcomes.reduce((s, o) => s + o.qualityScore, 0) / tierOutcomes.length;
    const avgErrors =
      tierOutcomes.reduce((s, o) => s + o.errorCount, 0) / tierOutcomes.length;

    if (avgQuality < 40 || avgErrors > 3) {
      return {
        shouldUpgrade: true,
        shouldDowngrade: false,
        reason: `Low quality (${avgQuality.toFixed(0)}) or high errors (${avgErrors.toFixed(1)}) for ${currentTier} tier on ${taskType}`,
      };
    }

    if (avgQuality > 85 && avgErrors < 0.5) {
      return {
        shouldUpgrade: false,
        shouldDowngrade: true,
        reason: `High quality (${avgQuality.toFixed(0)}) with few errors for ${currentTier} tier — consider a faster model`,
      };
    }

    return { shouldUpgrade: false, shouldDowngrade: false, reason: "Current tier is performing well" };
  }

  getInsights(): {
    recommendations: string[];
    topPerformers: string[];
    weakSpots: string[];
  } {
    const leaderboard = this.getLeaderboard();

    if (leaderboard.length === 0) {
      return {
        recommendations: [
          "Limited outcome data available. More samples will improve recommendation accuracy.",
        ],
        topPerformers: [],
        weakSpots: [],
      };
    }

    const recommendations: string[] = [];
    const topPerformers: string[] = [];
    const weakSpots: string[] = [];

    const totalSamples = leaderboard.reduce((s, e) => s + e.sampleCount, 0);
    if (totalSamples < 20) {
      recommendations.push(
        "Limited outcome data available. More samples will improve recommendation accuracy."
      );
    }

    for (const entry of leaderboard) {
      if (entry.score >= 60 && entry.sampleCount >= 3) {
        topPerformers.push(`${entry.model} on ${entry.taskType}`);
      }
      if (entry.avgQualityScore < 40 && entry.sampleCount >= 3) {
        weakSpots.push(`${entry.model} on ${entry.taskType} (avg quality: ${entry.avgQualityScore.toFixed(0)})`);
      }
    }

    if (topPerformers.length > 0) {
      recommendations.push(`Top performers: ${topPerformers.join(", ")}`);
    }
    if (weakSpots.length > 0) {
      recommendations.push(`Weak spots needing attention: ${weakSpots.join(", ")}`);
    }

    return { recommendations, topPerformers, weakSpots };
  }
}

export const outcomeLearningService = OutcomeLearningService.getInstance();
