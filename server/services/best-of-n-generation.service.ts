import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";
import { M4_PRO_OPTIMIZED } from "../lib/m4-pro-config";

interface GenerationCandidate {
  id: string;
  code: string;
  temperature: number;
  qualityScore: number;
  syntaxValid: boolean;
  renderScore: number;
  completenessScore: number;
  issues: string[];
  generationTimeMs: number;
}

interface BestOfNResult {
  selectedCandidate: GenerationCandidate;
  allCandidates: GenerationCandidate[];
  totalGenerationTimeMs: number;
  improvementOverFirst: number;
  strategy: string;
}

interface BestOfNConfig {
  n: number;
  temperatures: number[];
  qualityThreshold: number;
  maxParallelGenerations: number;
  earlyStopOnPerfect: boolean;
  scoringWeights: {
    syntax: number;
    completeness: number;
    quality: number;
    render: number;
  };
}

type QualityAnalyzer = (code: string) => Promise<{
  overallScore: number;
  syntaxValid: boolean;
  issues: string[];
}>;

type CodeGenerator = (prompt: string, systemMessage: string, temperature: number) => Promise<string>;

const qb = M4_PRO_OPTIMIZED.qualityBoost;

const DEFAULT_CONFIG: BestOfNConfig = {
  n: qb.enabled ? qb.bestOfN_count : 3,
  temperatures: qb.enabled ? [0.15, 0.3, 0.5, 0.7, 0.9] : [0.2, 0.5, 0.8],
  qualityThreshold: 85,
  maxParallelGenerations: qb.enabled ? qb.maxParallelGenerations : 3,
  earlyStopOnPerfect: true,
  scoringWeights: {
    syntax: 0.3,
    completeness: 0.25,
    quality: 0.3,
    render: 0.15,
  },
};

class BestOfNGenerationService extends BaseService {
  private static instance: BestOfNGenerationService | undefined;
  private config: BestOfNConfig = { ...DEFAULT_CONFIG };
  private metrics = {
    totalRuns: 0,
    averageImprovement: 0,
    averageBestScore: 0,
    perfectScoreRate: 0,
  };

  private constructor() {
    super("BestOfNGenerationService");
  }

  static getInstance(): BestOfNGenerationService {
    if (!BestOfNGenerationService.instance) {
      BestOfNGenerationService.instance = new BestOfNGenerationService();
    }
    return BestOfNGenerationService.instance;
  }

  destroy(): void {}

  protected async doInitialize(): Promise<void> {
    this.log("Best-of-N generation service initialized", { config: this.config });
  }

  protected async doShutdown(): Promise<void> {
    this.log("Best-of-N generation service shut down");
  }

  getConfig(): BestOfNConfig {
    return { ...this.config };
  }

  updateConfig(updates: Partial<BestOfNConfig>): void {
    if (updates.n !== undefined && updates.n >= 1 && updates.n <= 10) this.config.n = updates.n;
    if (updates.temperatures) this.config.temperatures = updates.temperatures.slice(0, 10);
    if (updates.qualityThreshold !== undefined) this.config.qualityThreshold = updates.qualityThreshold;
    if (updates.maxParallelGenerations !== undefined) this.config.maxParallelGenerations = updates.maxParallelGenerations;
    if (updates.earlyStopOnPerfect !== undefined) this.config.earlyStopOnPerfect = updates.earlyStopOnPerfect;
    if (updates.scoringWeights) this.config.scoringWeights = { ...this.config.scoringWeights, ...updates.scoringWeights };
  }

  async generateBestOfN(
    prompt: string,
    systemMessage: string,
    generator: CodeGenerator,
    analyzer: QualityAnalyzer,
    options?: Partial<BestOfNConfig>
  ): Promise<BestOfNResult> {
    const config = { ...this.config, ...options };
    const startTime = Date.now();
    const candidates: GenerationCandidate[] = [];

    const temperatures = config.temperatures.length >= config.n
      ? config.temperatures.slice(0, config.n)
      : this.generateTemperatureSpread(config.n);

    const batches = this.createBatches(temperatures, config.maxParallelGenerations);

    for (const batch of batches) {
      const batchPromises = batch.map(async (temp, idx) => {
        const genStart = Date.now();
        try {
          const code = await generator(prompt, systemMessage, temp);
          if (!code || code.length < 50) {
            return this.createFailedCandidate(`candidate_${candidates.length + idx}`, temp, genStart);
          }

          const analysis = await analyzer(code);
          const completeness = this.scoreCompleteness(code, prompt);
          const renderScore = this.scoreRenderability(code);

          const compositeScore = this.calculateCompositeScore(
            analysis.syntaxValid ? 100 : 30,
            completeness,
            analysis.overallScore,
            renderScore,
            config.scoringWeights
          );

          return {
            id: `candidate_${candidates.length + idx}`,
            code,
            temperature: temp,
            qualityScore: compositeScore,
            syntaxValid: analysis.syntaxValid,
            renderScore,
            completenessScore: completeness,
            issues: analysis.issues,
            generationTimeMs: Date.now() - genStart,
          } as GenerationCandidate;
        } catch (err) {
          return this.createFailedCandidate(`candidate_${candidates.length + idx}`, temp, genStart);
        }
      });

      const batchResults = await Promise.all(batchPromises);
      candidates.push(...batchResults);

      if (config.earlyStopOnPerfect) {
        const perfect = candidates.find(c => c.qualityScore >= config.qualityThreshold && c.syntaxValid);
        if (perfect) {
          this.log("Early stop: found candidate meeting quality threshold", {
            score: perfect.qualityScore,
            temperature: perfect.temperature,
          });
          break;
        }
      }
    }

    const sorted = [...candidates].sort((a, b) => b.qualityScore - a.qualityScore);
    const best = sorted[0];
    const first = candidates[0];
    const improvement = first ? best.qualityScore - first.qualityScore : 0;

    this.updateMetrics(best.qualityScore, improvement);

    const result: BestOfNResult = {
      selectedCandidate: best,
      allCandidates: sorted,
      totalGenerationTimeMs: Date.now() - startTime,
      improvementOverFirst: improvement,
      strategy: `best-of-${candidates.length} (temps: ${candidates.map(c => c.temperature).join(", ")})`,
    };

    this.log("Best-of-N generation complete", {
      n: candidates.length,
      bestScore: best.qualityScore,
      improvement,
      timeMs: result.totalGenerationTimeMs,
    });

    return result;
  }

  shouldUseBestOfN(promptComplexity: number, modelCapability: string): { use: boolean; n: number; reason: string } {
    if (promptComplexity >= 8) {
      return { use: true, n: 5, reason: "High complexity prompt benefits from multiple candidates" };
    }
    if (promptComplexity >= 5) {
      return { use: true, n: 3, reason: "Medium complexity prompt benefits from candidate selection" };
    }
    if (modelCapability === "low" || modelCapability === "unknown") {
      return { use: true, n: 3, reason: "Lower capability model benefits from multiple attempts" };
    }
    return { use: false, n: 1, reason: "Simple prompt with capable model, single generation sufficient" };
  }

  getMetrics() {
    return { ...this.metrics };
  }

  private generateTemperatureSpread(n: number): number[] {
    if (n === 1) return [0.3];
    if (n === 2) return [0.2, 0.6];
    const temps: number[] = [];
    for (let i = 0; i < n; i++) {
      temps.push(Math.round((0.1 + (i * 0.8) / (n - 1)) * 100) / 100);
    }
    return temps;
  }

  private createBatches<T>(items: T[], batchSize: number): T[][] {
    const batches: T[][] = [];
    for (let i = 0; i < items.length; i += batchSize) {
      batches.push(items.slice(i, i + batchSize));
    }
    return batches;
  }

  private createFailedCandidate(id: string, temperature: number, startTime: number): GenerationCandidate {
    return {
      id,
      code: "",
      temperature,
      qualityScore: 0,
      syntaxValid: false,
      renderScore: 0,
      completenessScore: 0,
      issues: ["Generation failed or returned empty"],
      generationTimeMs: Date.now() - startTime,
    };
  }

  private scoreCompleteness(code: string, prompt: string): number {
    let score = 50;
    const promptLower = prompt.toLowerCase();
    const codeLower = code.toLowerCase();

    const uiKeywords = ["button", "form", "input", "table", "list", "card", "modal", "nav", "header", "footer", "sidebar"];
    const matchedKeywords = uiKeywords.filter(k => promptLower.includes(k) && codeLower.includes(k));
    score += matchedKeywords.length * 5;

    if (code.includes("useState")) score += 5;
    if (code.includes("useEffect")) score += 3;
    if (code.includes("onClick") || code.includes("onSubmit") || code.includes("onChange")) score += 5;
    if (code.includes("className")) score += 3;
    if (code.includes("return") && code.includes("<")) score += 5;

    const componentCount = (code.match(/function\s+[A-Z]|const\s+[A-Z]\w+\s*=/g) || []).length;
    score += Math.min(componentCount * 3, 15);

    return Math.min(score, 100);
  }

  private scoreRenderability(code: string): number {
    let score = 50;

    if (code.includes("ReactDOM.render") || code.includes("createRoot") || code.includes("ReactDOM.createRoot")) score += 15;
    if (code.includes("document.getElementById")) score += 5;
    if (code.includes("export default") || code.includes("export function")) score += 10;

    const hasJSX = /<\w+/.test(code);
    if (hasJSX) score += 10;

    const hasReturn = /return\s*\(?\s*</.test(code);
    if (hasReturn) score += 10;

    return Math.min(score, 100);
  }

  private calculateCompositeScore(
    syntaxScore: number,
    completenessScore: number,
    qualityScore: number,
    renderScore: number,
    weights: BestOfNConfig["scoringWeights"]
  ): number {
    return Math.round(
      syntaxScore * weights.syntax +
      completenessScore * weights.completeness +
      qualityScore * weights.quality +
      renderScore * weights.render
    );
  }

  private updateMetrics(bestScore: number, improvement: number): void {
    this.metrics.totalRuns++;
    const runs = this.metrics.totalRuns;
    this.metrics.averageBestScore = ((this.metrics.averageBestScore * (runs - 1)) + bestScore) / runs;
    this.metrics.averageImprovement = ((this.metrics.averageImprovement * (runs - 1)) + improvement) / runs;
    if (bestScore >= 90) {
      this.metrics.perfectScoreRate = ((this.metrics.perfectScoreRate * (runs - 1)) + 1) / runs;
    } else {
      this.metrics.perfectScoreRate = (this.metrics.perfectScoreRate * (runs - 1)) / runs;
    }
  }
}

export const bestOfNGenerationService = lazyService(() => BestOfNGenerationService.getInstance());
export type { BestOfNResult, BestOfNConfig, GenerationCandidate };
