import { BaseService } from "../lib/base-service";

interface OutcomeData {
  strategyId: string;
  model: string;
  taskType: string;
  promptComplexity: number;
  stepCount: number;
  qualityScore: number;
  completionRate: number;
  totalDurationMs: number;
  tokensUsed: number;
  errorsEncountered: number;
}

interface ModelProfile {
  model: string;
  taskType: string;
  sampleCount: number;
  avgQualityScore: number;
  avgCompletionRate: number;
  avgStepCount: number;
  avgErrorRate: number;
  confidenceLevel: number;
}

interface DecompositionStrategy {
  id: string;
  stepCount: number;
  stepGranularity: "coarse" | "medium" | "fine";
  mergeThreshold: number;
  splitThreshold: number;
  parallelizable: boolean;
}

class AdaptiveDecompositionService extends BaseService {
  private static instance: AdaptiveDecompositionService;
  private outcomes: Map<string, OutcomeData[]> = new Map();

  private constructor() {
    super("AdaptiveDecompositionService");
  }

  static getInstance(): AdaptiveDecompositionService {
    if (!AdaptiveDecompositionService.instance) {
      AdaptiveDecompositionService.instance = new AdaptiveDecompositionService();
    }
    return AdaptiveDecompositionService.instance;
  }

  destroy(): void {
    this.log("Shutting down AdaptiveDecompositionService");
    this.outcomes.clear();
  }

  private profileKey(model: string, taskType: string): string {
    return `${model}::${taskType}`;
  }

  private isSmallModel(model: string): boolean {
    return /\b(3b|7b)\b/i.test(model);
  }

  getOptimalStrategy(model: string, taskType: string, complexity: number): DecompositionStrategy {
    const profile = this.getModelProfile(model, taskType);
    if (profile && profile.confidenceLevel >= 0.5) {
      return {
        id: `${model}-${taskType}-learned`,
        stepCount: Math.round(profile.avgStepCount),
        stepGranularity: complexity > 10 ? "fine" : complexity > 5 ? "medium" : "coarse",
        mergeThreshold: complexity > 10 ? 1000 : complexity > 5 ? 1500 : 2000,
        splitThreshold: complexity > 10 ? 4000 : complexity > 5 ? 6000 : 8000,
        parallelizable: complexity > 5,
      };
    }

    let stepCount: number;
    let stepGranularity: "coarse" | "medium" | "fine";
    let mergeThreshold: number;
    let splitThreshold: number;
    let parallelizable: boolean;

    if (complexity <= 5) {
      stepCount = 1;
      stepGranularity = "coarse";
      mergeThreshold = 2000;
      splitThreshold = 8000;
      parallelizable = false;
    } else if (complexity <= 10) {
      stepCount = 3;
      stepGranularity = "medium";
      mergeThreshold = 1500;
      splitThreshold = 6000;
      parallelizable = true;
    } else {
      stepCount = 5;
      stepGranularity = "fine";
      mergeThreshold = 1000;
      splitThreshold = 4000;
      parallelizable = true;
    }

    if (this.isSmallModel(model)) {
      stepCount += 1;
      splitThreshold = Math.round(splitThreshold * 0.7);
    }

    return {
      id: `${model}-${taskType}-default`,
      stepCount,
      stepGranularity,
      mergeThreshold,
      splitThreshold,
      parallelizable,
    };
  }

  recordOutcome(data: OutcomeData): void {
    const key = this.profileKey(data.model, data.taskType);
    const existing = this.outcomes.get(key) || [];
    existing.push(data);
    this.outcomes.set(key, existing);
  }

  getModelProfile(model: string, taskType: string): ModelProfile | null {
    const key = this.profileKey(model, taskType);
    const data = this.outcomes.get(key);
    if (!data || data.length === 0) return null;

    const sampleCount = data.length;
    const avgQualityScore = data.reduce((s, d) => s + d.qualityScore, 0) / sampleCount;
    const avgCompletionRate = data.reduce((s, d) => s + d.completionRate, 0) / sampleCount;
    const avgStepCount = data.reduce((s, d) => s + d.stepCount, 0) / sampleCount;
    const avgErrorRate = data.reduce((s, d) => s + d.errorsEncountered, 0) / sampleCount;
    const confidenceLevel = Math.min(sampleCount / 10, 1);

    return {
      model,
      taskType,
      sampleCount,
      avgQualityScore,
      avgCompletionRate,
      avgStepCount,
      avgErrorRate,
      confidenceLevel,
    };
  }

  getAllProfiles(): ModelProfile[] {
    const profiles: ModelProfile[] = [];
    for (const [key] of this.outcomes) {
      const [model, taskType] = key.split("::");
      const profile = this.getModelProfile(model, taskType);
      if (profile) profiles.push(profile);
    }
    return profiles.sort((a, b) => b.avgQualityScore - a.avgQualityScore);
  }

  getRecommendation(model: string): {
    recommendations: string[];
    strongTaskTypes: string[];
    weakTaskTypes: string[];
  } {
    const modelProfiles: ModelProfile[] = [];
    for (const [key] of this.outcomes) {
      const [m, taskType] = key.split("::");
      if (m === model) {
        const profile = this.getModelProfile(m, taskType);
        if (profile) modelProfiles.push(profile);
      }
    }

    if (modelProfiles.length === 0) {
      return {
        recommendations: [`No data available for model "${model}". Run some tasks first.`],
        strongTaskTypes: [],
        weakTaskTypes: [],
      };
    }

    const strongTaskTypes = modelProfiles
      .filter((p) => p.avgQualityScore >= 70 && p.avgCompletionRate >= 0.8)
      .map((p) => p.taskType);
    const weakTaskTypes = modelProfiles
      .filter((p) => p.avgQualityScore < 50 || p.avgCompletionRate < 0.6)
      .map((p) => p.taskType);

    const recommendations: string[] = [];
    if (strongTaskTypes.length > 0) {
      recommendations.push(`Strong performance on: ${strongTaskTypes.join(", ")}`);
    }
    if (weakTaskTypes.length > 0) {
      recommendations.push(`Consider different strategies for: ${weakTaskTypes.join(", ")}`);
    }
    if (recommendations.length === 0) {
      recommendations.push("Performance is average across all task types.");
    }

    return { recommendations, strongTaskTypes, weakTaskTypes };
  }

  getDecompositionThresholds(): {
    decompositionThreshold: number;
    contextWindowSize: number;
    maxSteps: number;
  } {
    return {
      decompositionThreshold: 5,
      contextWindowSize: 8000,
      maxSteps: 10,
    };
  }
}

export const adaptiveDecompositionService = AdaptiveDecompositionService.getInstance();
