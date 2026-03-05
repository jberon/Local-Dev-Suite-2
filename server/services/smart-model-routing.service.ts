import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";
import { M4_PRO_OPTIMIZED } from "../lib/m4-pro-config";

type TaskComplexity = "trivial" | "simple" | "medium" | "complex" | "extreme";

interface RoutingDecision {
  complexity: TaskComplexity;
  complexityScore: number;
  strategy: GenerationStrategy;
  reasoning: string;
  estimatedTokens: number;
  suggestedTemperature: number;
  suggestedMaxTokens: number;
  useMultiPass: boolean;
  useBestOfN: boolean;
  bestOfN_count: number;
  useTemplates: boolean;
  useDecomposition: boolean;
  useCloudFallback: boolean;
}

type GenerationStrategy =
  | "single-pass-fast"
  | "single-pass-templated"
  | "multi-pass-standard"
  | "multi-pass-best-of-n"
  | "decomposed-pipeline"
  | "cloud-assisted";

interface TaskFeatures {
  promptLength: number;
  componentCount: number;
  hasDataModel: boolean;
  hasAPI: boolean;
  hasAuth: boolean;
  hasRouting: boolean;
  hasAnimation: boolean;
  hasForms: boolean;
  hasStateManagement: boolean;
  hasExternalDeps: boolean;
  isRefinement: boolean;
  existingCodeLength: number;
}

interface ModelCapability {
  name: string;
  tier: "low" | "medium" | "high" | "cloud";
  contextWindow: number;
  estimatedCodingScore: number;
}

const COMPLEXITY_THRESHOLDS = {
  trivial: { maxScore: 2, strategy: "single-pass-fast" as GenerationStrategy },
  simple: { maxScore: 4, strategy: "single-pass-templated" as GenerationStrategy },
  medium: { maxScore: 6, strategy: "multi-pass-standard" as GenerationStrategy },
  complex: { maxScore: 8, strategy: "multi-pass-best-of-n" as GenerationStrategy },
  extreme: { maxScore: 10, strategy: "decomposed-pipeline" as GenerationStrategy },
};

class SmartModelRoutingService extends BaseService {
  private static instance: SmartModelRoutingService | undefined;
  private modelProfiles = new Map<string, ModelCapability>();
  private routingHistory: Array<{ prompt: string; decision: RoutingDecision; outcome: string; timestamp: number }> = [];

  private constructor() {
    super("SmartModelRoutingService");
  }

  static getInstance(): SmartModelRoutingService {
    if (!SmartModelRoutingService.instance) {
      SmartModelRoutingService.instance = new SmartModelRoutingService();
    }
    return SmartModelRoutingService.instance;
  }

  destroy(): void {}

  protected async doInitialize(): Promise<void> {
    this.log("Smart model routing service initialized");
  }

  protected async doShutdown(): Promise<void> {
    this.routingHistory = [];
  }

  routeTask(prompt: string, existingCode?: string, modelName?: string): RoutingDecision {
    const features = this.extractTaskFeatures(prompt, existingCode);
    const complexityScore = this.calculateComplexity(features);
    const complexity = this.classifyComplexity(complexityScore);
    const model = this.getModelCapability(modelName);
    const strategy = this.selectStrategy(complexity, complexityScore, model, features);

    const decision: RoutingDecision = {
      complexity,
      complexityScore,
      strategy: strategy.name,
      reasoning: strategy.reasoning,
      estimatedTokens: this.estimateTokens(features, complexity),
      suggestedTemperature: this.suggestTemperature(complexity, features),
      suggestedMaxTokens: this.suggestMaxTokens(complexity),
      useMultiPass: strategy.useMultiPass,
      useBestOfN: strategy.useBestOfN,
      bestOfN_count: strategy.bestOfN_count,
      useTemplates: strategy.useTemplates,
      useDecomposition: strategy.useDecomposition,
      useCloudFallback: strategy.useCloudFallback,
    };

    this.routingHistory.push({
      prompt: prompt.substring(0, 100),
      decision,
      outcome: "pending",
      timestamp: Date.now(),
    });
    if (this.routingHistory.length > 200) this.routingHistory.shift();

    this.log("Task routed", {
      complexity,
      score: complexityScore,
      strategy: strategy.name,
    });

    return decision;
  }

  recordOutcome(prompt: string, success: boolean, qualityScore: number): void {
    const entry = this.routingHistory.find(h => h.prompt === prompt.substring(0, 100) && h.outcome === "pending");
    if (entry) {
      entry.outcome = success ? `success:${qualityScore}` : `failed:${qualityScore}`;
    }
  }

  registerModel(name: string, capability: ModelCapability): void {
    this.modelProfiles.set(name.toLowerCase(), capability);
  }

  getRoutingStats() {
    const total = this.routingHistory.filter(h => h.outcome !== "pending").length;
    const successes = this.routingHistory.filter(h => h.outcome.startsWith("success")).length;
    const byStrategy = new Map<string, { count: number; successRate: number }>();

    for (const entry of this.routingHistory) {
      if (entry.outcome === "pending") continue;
      const s = entry.decision.strategy;
      const existing = byStrategy.get(s) || { count: 0, successRate: 0 };
      existing.count++;
      if (entry.outcome.startsWith("success")) {
        existing.successRate = ((existing.successRate * (existing.count - 1)) + 1) / existing.count;
      } else {
        existing.successRate = (existing.successRate * (existing.count - 1)) / existing.count;
      }
      byStrategy.set(s, existing);
    }

    return {
      totalRouted: this.routingHistory.length,
      completedRoutes: total,
      overallSuccessRate: total > 0 ? successes / total : 0,
      strategyBreakdown: Object.fromEntries(byStrategy),
    };
  }

  private extractTaskFeatures(prompt: string, existingCode?: string): TaskFeatures {
    const lower = prompt.toLowerCase();
    return {
      promptLength: prompt.length,
      componentCount: this.countRequestedComponents(lower),
      hasDataModel: /\b(database|schema|model|data|table|entity|crud)\b/.test(lower),
      hasAPI: /\b(api|endpoint|fetch|request|backend|server|rest)\b/.test(lower),
      hasAuth: /\b(auth|login|signup|register|password|session|token|jwt)\b/.test(lower),
      hasRouting: /\b(route|page|navigation|nav|link|multi.?page|spa)\b/.test(lower),
      hasAnimation: /\b(animat|transition|motion|fade|slide|hover effect)\b/.test(lower),
      hasForms: /\b(form|input|submit|validation|field|textarea|select|dropdown)\b/.test(lower),
      hasStateManagement: /\b(state|redux|zustand|context|store|global state)\b/.test(lower),
      hasExternalDeps: /\b(chart|graph|map|pdf|video|audio|3d|webgl|canvas)\b/.test(lower),
      isRefinement: !!existingCode && existingCode.length > 100,
      existingCodeLength: existingCode?.length || 0,
    };
  }

  private countRequestedComponents(prompt: string): number {
    const componentKeywords = [
      "header", "footer", "sidebar", "navbar", "nav",
      "card", "list", "table", "form", "modal", "dialog",
      "dashboard", "chart", "profile", "settings",
      "search", "filter", "pagination", "tabs",
      "carousel", "gallery", "timeline", "calendar",
    ];
    return componentKeywords.filter(k => prompt.includes(k)).length;
  }

  private calculateComplexity(features: TaskFeatures): number {
    let score = 0;

    if (features.isRefinement) score -= 1;

    if (features.promptLength > 500) score += 2;
    else if (features.promptLength > 200) score += 1;

    score += Math.min(features.componentCount * 0.5, 3);

    if (features.hasDataModel) score += 1.5;
    if (features.hasAPI) score += 1.5;
    if (features.hasAuth) score += 2;
    if (features.hasRouting) score += 1;
    if (features.hasAnimation) score += 0.5;
    if (features.hasForms) score += 0.5;
    if (features.hasStateManagement) score += 1;
    if (features.hasExternalDeps) score += 1;

    return Math.max(0, Math.min(10, score));
  }

  private classifyComplexity(score: number): TaskComplexity {
    if (score <= COMPLEXITY_THRESHOLDS.trivial.maxScore) return "trivial";
    if (score <= COMPLEXITY_THRESHOLDS.simple.maxScore) return "simple";
    if (score <= COMPLEXITY_THRESHOLDS.medium.maxScore) return "medium";
    if (score <= COMPLEXITY_THRESHOLDS.complex.maxScore) return "complex";
    return "extreme";
  }

  private getModelCapability(modelName?: string): ModelCapability {
    if (!modelName) return { name: "unknown", tier: "medium", contextWindow: 8192, estimatedCodingScore: 65 };

    const cached = this.modelProfiles.get(modelName.toLowerCase());
    if (cached) return cached;

    const lower = modelName.toLowerCase();
    if (lower.includes("gpt-4") || lower.includes("claude") || lower.includes("gemini")) {
      return { name: modelName, tier: "cloud", contextWindow: 128000, estimatedCodingScore: 90 };
    }
    if (lower.includes("70b") || lower.includes("72b") || lower.includes("34b") || lower.includes("33b")) {
      return { name: modelName, tier: "high", contextWindow: 32768, estimatedCodingScore: 78 };
    }
    if (lower.includes("13b") || lower.includes("14b") || lower.includes("qwen2.5-coder")) {
      return { name: modelName, tier: "medium", contextWindow: 16384, estimatedCodingScore: 68 };
    }
    return { name: modelName, tier: "low", contextWindow: 8192, estimatedCodingScore: 55 };
  }

  private selectStrategy(
    complexity: TaskComplexity,
    score: number,
    model: ModelCapability,
    features: TaskFeatures
  ): {
    name: GenerationStrategy;
    reasoning: string;
    useMultiPass: boolean;
    useBestOfN: boolean;
    bestOfN_count: number;
    useTemplates: boolean;
    useDecomposition: boolean;
    useCloudFallback: boolean;
  } {
    if (features.isRefinement && score < 5) {
      return {
        name: "single-pass-fast",
        reasoning: "Refinement of existing code with low complexity - single pass is efficient",
        useMultiPass: false,
        useBestOfN: false,
        bestOfN_count: 1,
        useTemplates: false,
        useDecomposition: false,
        useCloudFallback: false,
      };
    }

    if (complexity === "trivial") {
      return {
        name: "single-pass-fast",
        reasoning: "Trivial task - fast single-pass generation",
        useMultiPass: false,
        useBestOfN: false,
        bestOfN_count: 1,
        useTemplates: false,
        useDecomposition: false,
        useCloudFallback: false,
      };
    }

    if (complexity === "simple") {
      return {
        name: "single-pass-templated",
        reasoning: "Simple task - template-augmented single pass for reliable output",
        useMultiPass: false,
        useBestOfN: model.tier === "low",
        bestOfN_count: model.tier === "low" ? 3 : 1,
        useTemplates: true,
        useDecomposition: false,
        useCloudFallback: false,
      };
    }

    const qb = M4_PRO_OPTIMIZED.qualityBoost;
    const hwBoosted = qb.enabled;

    if (complexity === "medium") {
      const useBestOfN = model.tier !== "cloud";
      return {
        name: useBestOfN ? "multi-pass-best-of-n" : "multi-pass-standard",
        reasoning: `Medium complexity - multi-pass with ${useBestOfN ? "best-of-N candidate selection" : "self-critique"}${hwBoosted ? " (hardware-boosted)" : ""}`,
        useMultiPass: true,
        useBestOfN,
        bestOfN_count: useBestOfN ? (hwBoosted ? qb.bestOfN_count : 3) : 1,
        useTemplates: true,
        useDecomposition: false,
        useCloudFallback: false,
      };
    }

    if (complexity === "complex") {
      return {
        name: "multi-pass-best-of-n",
        reasoning: `Complex task - multi-pass with best-of-N and template composition${hwBoosted ? " (hardware-boosted)" : ""}`,
        useMultiPass: true,
        useBestOfN: true,
        bestOfN_count: hwBoosted ? qb.bestOfN_count : (model.tier === "low" ? 5 : 3),
        useTemplates: true,
        useDecomposition: hwBoosted || score >= 7,
        useCloudFallback: model.tier === "low",
      };
    }

    return {
      name: "decomposed-pipeline",
      reasoning: `Extreme complexity - full decomposition pipeline with all quality measures${hwBoosted ? " (hardware-boosted)" : ""}`,
      useMultiPass: true,
      useBestOfN: true,
      bestOfN_count: hwBoosted ? qb.bestOfN_count : (model.tier === "low" ? 5 : 3),
      useTemplates: true,
      useDecomposition: true,
      useCloudFallback: true,
    };
  }

  private estimateTokens(features: TaskFeatures, complexity: TaskComplexity): number {
    const base: Record<TaskComplexity, number> = {
      trivial: 500,
      simple: 1500,
      medium: 3000,
      complex: 6000,
      extreme: 10000,
    };

    let estimate = base[complexity];
    if (features.hasDataModel) estimate += 1000;
    if (features.hasAPI) estimate += 1500;
    if (features.hasAuth) estimate += 2000;
    if (features.hasRouting) estimate += 1000;
    if (features.existingCodeLength > 0) estimate += Math.min(features.existingCodeLength / 4, 3000);
    return estimate;
  }

  private suggestTemperature(complexity: TaskComplexity, features: TaskFeatures): number {
    if (features.isRefinement) return 0.15;
    const temps: Record<TaskComplexity, number> = {
      trivial: 0.1,
      simple: 0.2,
      medium: 0.3,
      complex: 0.4,
      extreme: 0.5,
    };
    return temps[complexity];
  }

  private suggestMaxTokens(complexity: TaskComplexity): number {
    const hwBoosted = M4_PRO_OPTIMIZED.qualityBoost.enabled;
    const tokens: Record<TaskComplexity, number> = {
      trivial: 2048,
      simple: 4096,
      medium: hwBoosted ? 8192 : 6144,
      complex: hwBoosted ? 12288 : 8192,
      extreme: hwBoosted ? 16384 : 12288,
    };
    return tokens[complexity];
  }
}

export const smartModelRoutingService = lazyService(() => SmartModelRoutingService.getInstance());
export type { RoutingDecision, TaskComplexity, GenerationStrategy };
