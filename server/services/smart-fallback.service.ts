import logger from "../lib/logger";
import { BaseService } from "../lib/base-service";

export interface FallbackDecision {
  shouldFallback: boolean;
  reason: string;
  qualityScore: number;
  consecutiveFailures: number;
  suggestedProvider: string | null;
}

export interface FallbackConfig {
  qualityThreshold: number; // default 70
  maxConsecutiveFailures: number; // default 2
  autoFallback: boolean; // default false - requires user consent
  preferredProvider: "openai" | "groq" | "together" | null;
}

export interface FallbackMetrics {
  localGenerations: number;
  cloudFallbacks: number;
  localSuccessRate: number;
  averageLocalScore: number;
  averageCloudScore: number;
}

class SmartFallbackService extends BaseService {
  private static instance: SmartFallbackService;

  private config: FallbackConfig = {
    qualityThreshold: 70,
    maxConsecutiveFailures: 2,
    autoFallback: false,
    preferredProvider: "openai",
  };

  private metrics = {
    localGenerations: 0,
    localSuccesses: 0,
    localTotalScore: 0,
    cloudFallbacks: 0,
    cloudSuccesses: 0,
    cloudTotalScore: 0,
  };

  private projectFailureCounts: Map<string, number> = new Map();

  private constructor() {
    super("SmartFallbackService");
  }

  static getInstance(): SmartFallbackService {
    if (!SmartFallbackService.instance) {
      SmartFallbackService.instance = new SmartFallbackService();
    }
    return SmartFallbackService.instance;
  }

  evaluateQuality(
    projectId: string,
    qualityScore: number,
    wasAutoFixed: boolean,
    fixAttempts: number
  ): FallbackDecision {
    const consecutiveFailures = this.projectFailureCounts.get(projectId) || 0;
    const reasons: string[] = [];
    let suggestedProvider = this.config.preferredProvider;

    // Check quality score threshold
    const qualityIssue = qualityScore < this.config.qualityThreshold;
    if (qualityIssue) {
      reasons.push(`Quality score ${qualityScore} is below threshold ${this.config.qualityThreshold}`);
    }

    // Check auto-fix attempts
    if (fixAttempts >= 2) {
      reasons.push(`Multiple auto-fix attempts required (${fixAttempts} attempts)`);
    }

    // Check consecutive failures
    let incrementFailures = false;
    if (qualityIssue || fixAttempts >= 2) {
      incrementFailures = true;
    }

    if (consecutiveFailures >= this.config.maxConsecutiveFailures) {
      reasons.push(`${consecutiveFailures} consecutive failures for this project`);
    }

    // Determine fallback decision
    const shouldFallback =
      qualityIssue ||
      (fixAttempts >= 2) ||
      consecutiveFailures >= this.config.maxConsecutiveFailures;

    // If we should fallback but don't have a provider, handle it
    if (shouldFallback && !suggestedProvider) {
      suggestedProvider = "openai"; // Default fallback provider
    }

    // Update consecutive failures counter
    if (incrementFailures) {
      this.projectFailureCounts.set(projectId, consecutiveFailures + 1);
    }

    const decision: FallbackDecision = {
      shouldFallback,
      reason: reasons.length > 0 ? reasons.join("; ") : "Local quality is sufficient",
      qualityScore,
      consecutiveFailures,
      suggestedProvider: shouldFallback ? suggestedProvider : null,
    };

    this.log("Quality evaluation completed", {
      projectId,
      qualityScore,
      wasAutoFixed,
      fixAttempts,
      consecutiveFailures,
      shouldFallback: decision.shouldFallback,
    });

    return decision;
  }

  recordLocalResult(projectId: string, score: number, success: boolean): void {
    this.metrics.localGenerations++;
    this.metrics.localTotalScore += score;

    if (success) {
      this.metrics.localSuccesses++;
      // Reset failure counter on success
      this.projectFailureCounts.delete(projectId);
    }

    this.log("Local generation result recorded", {
      projectId,
      score,
      success,
      totalLocalGenerations: this.metrics.localGenerations,
    });
  }

  recordCloudResult(projectId: string, score: number, success: boolean): void {
    this.metrics.cloudFallbacks++;
    this.metrics.cloudTotalScore += score;

    if (success) {
      this.metrics.cloudSuccesses++;
      // Reset failure counter on successful cloud fallback
      this.projectFailureCounts.delete(projectId);
    }

    this.log("Cloud fallback result recorded", {
      projectId,
      score,
      success,
      totalCloudFallbacks: this.metrics.cloudFallbacks,
    });
  }

  getMetrics(): FallbackMetrics {
    const localSuccessRate =
      this.metrics.localGenerations > 0
        ? (this.metrics.localSuccesses / this.metrics.localGenerations) * 100
        : 0;

    const averageLocalScore =
      this.metrics.localGenerations > 0
        ? this.metrics.localTotalScore / this.metrics.localGenerations
        : 0;

    const averageCloudScore =
      this.metrics.cloudFallbacks > 0
        ? this.metrics.cloudTotalScore / this.metrics.cloudFallbacks
        : 0;

    return {
      localGenerations: this.metrics.localGenerations,
      cloudFallbacks: this.metrics.cloudFallbacks,
      localSuccessRate,
      averageLocalScore,
      averageCloudScore,
    };
  }

  getConfig(): FallbackConfig {
    return { ...this.config };
  }

  updateConfig(updates: Partial<FallbackConfig>): void {
    const previousConfig = { ...this.config };
    this.config = { ...this.config, ...updates };

    this.log("Fallback config updated", {
      previousConfig,
      newConfig: this.config,
      updates,
    });
  }

  formatFallbackSuggestion(decision: FallbackDecision): string {
    if (!decision.shouldFallback) {
      return "Your local model is performing well. No fallback needed.";
    }

    const provider = decision.suggestedProvider || "a cloud provider";

    let message = `Your local model needs assistance.\n\n`;
    message += `**Why?** ${decision.reason}\n\n`;
    message += `**What happens next?** Your code prompt will be sent to ${provider}. `;
    message += `No project data, history, or personal information is shared.\n\n`;
    message += `**Your choice:** You can:\n`;
    message += `- Accept the fallback to ${provider} for better results\n`;
    message += `- Continue with your local model\n`;
    message += `- Simplify your request and try again`;

    return message;
  }

  resetProjectTracking(projectId: string): void {
    this.projectFailureCounts.delete(projectId);
    this.log("Project tracking reset", { projectId });
  }

  destroy(): void {
    this.log("SmartFallbackService destroyed");
    this.projectFailureCounts.clear();
  }
}

export const smartFallbackService = SmartFallbackService.getInstance();
