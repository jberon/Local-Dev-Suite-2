import { BaseService, ManagedMap } from "../lib/base-service";
import { storage } from "../storage";
import type { CodeReview, ReviewFinding } from "@shared/schema";
import { lazyService } from "../lib/lazy-service";

export interface ReviewPattern {
  category: string;
  description: string;
  frequency: number;
  severity: "critical" | "warning" | "suggestion";
  avoidInstruction: string;
}

export interface ProjectReviewLearnings {
  projectId: string;
  patterns: ReviewPattern[];
  totalReviews: number;
  averageScore: number;
  lastUpdated: number;
}

class ReviewLearningService extends BaseService {
  private static instance: ReviewLearningService;
  private learnings: ManagedMap<string, ProjectReviewLearnings>;

  private constructor() {
    super("ReviewLearningService");
    this.learnings = this.createManagedMap<string, ProjectReviewLearnings>({ maxSize: 200, strategy: "lru" });
  }

  static getInstance(): ReviewLearningService {
    if (!ReviewLearningService.instance) {
      ReviewLearningService.instance = new ReviewLearningService();
    }
    return ReviewLearningService.instance;
  }

  async learnFromReview(projectId: string, review: CodeReview): Promise<void> {
    if (!review.findings || review.findings.length === 0) return;

    const existing = this.learnings.get(projectId) || {
      projectId,
      patterns: [],
      totalReviews: 0,
      averageScore: 0,
      lastUpdated: Date.now()
    };

    existing.totalReviews++;

    if (review.score !== undefined && review.score !== null) {
      existing.averageScore = existing.totalReviews === 1
        ? review.score
        : (existing.averageScore * (existing.totalReviews - 1) + review.score) / existing.totalReviews;
    }

    for (const finding of review.findings) {
      const existingPattern = existing.patterns.find(
        p => p.category === finding.category && p.description === finding.description
      );

      if (existingPattern) {
        existingPattern.frequency++;
        if (existingPattern.frequency >= 3 && existingPattern.severity === "suggestion") {
          existingPattern.severity = "warning";
        }
      } else {
        existing.patterns.push({
          category: finding.category,
          description: finding.description,
          frequency: 1,
          severity: finding.severity === "critical" ? "critical" : finding.severity === "warning" ? "warning" : "suggestion",
          avoidInstruction: this.buildAvoidInstruction(finding)
        });
      }
    }

    existing.patterns.sort((a, b) => {
      const severityWeight = { critical: 3, warning: 2, suggestion: 1 };
      return (b.frequency * severityWeight[b.severity]) - (a.frequency * severityWeight[a.severity]);
    });
    existing.patterns = existing.patterns.slice(0, 20);

    existing.lastUpdated = Date.now();
    this.learnings.set(projectId, existing);

    this.log("Learned from review", {
      projectId,
      findingsProcessed: review.findings.length,
      totalPatterns: existing.patterns.length,
      totalReviews: existing.totalReviews
    });
  }

  async loadFromHistory(projectId: string): Promise<void> {
    if (this.learnings.has(projectId)) return;

    try {
      const reviews = await storage.getCodeReviewsForProject(projectId);
      const completedReviews = reviews.filter(r => r.status === "completed" && r.findings && r.findings.length > 0);

      for (const review of completedReviews) {
        await this.learnFromReview(projectId, review);
      }
    } catch (error) {
      this.log("Failed to load review history", { projectId, error: String(error) });
    }
  }

  getGuardrails(projectId: string): string[] {
    const learning = this.learnings.get(projectId);
    if (!learning || learning.patterns.length === 0) return [];

    const guardrails: string[] = [];

    const critical = learning.patterns.filter(p => p.severity === "critical" || p.frequency >= 3);
    for (const p of critical.slice(0, 5)) {
      guardrails.push(p.avoidInstruction);
    }

    const warnings = learning.patterns.filter(p => p.severity === "warning" && p.frequency >= 2);
    for (const p of warnings.slice(0, 3)) {
      guardrails.push(p.avoidInstruction);
    }

    return guardrails;
  }

  formatForPrompt(projectId: string): string {
    const guardrails = this.getGuardrails(projectId);
    if (guardrails.length === 0) return "";

    const learning = this.learnings.get(projectId);
    let header = "Based on previous code reviews";
    if (learning) {
      header += ` (${learning.totalReviews} reviews, avg score: ${Math.round(learning.averageScore)}/100)`;
    }
    header += ", ensure the following:";

    return `${header}\n${guardrails.map(g => `- ${g}`).join('\n')}`;
  }

  getLearnings(projectId: string): ProjectReviewLearnings | undefined {
    return this.learnings.get(projectId);
  }

  private buildAvoidInstruction(finding: ReviewFinding): string {
    const categoryInstructions: Record<string, string> = {
      bug: "Avoid this bug pattern",
      security: "CRITICAL: Prevent this security issue",
      performance: "Optimize to avoid this performance issue",
      accessibility: "Ensure accessibility",
      "best-practice": "Follow this best practice",
      "error-handling": "Implement proper error handling",
      style: "Follow this code style guideline",
      architecture: "Follow this architectural pattern"
    };

    const prefix = categoryInstructions[finding.category] || "Ensure";

    if (finding.suggestion) {
      return `${prefix}: ${finding.suggestion}`;
    }
    return `${prefix}: ${finding.description}`;
  }

  destroy(): void {
    this.learnings.clear();
    this.log("ReviewLearningService shut down");
  }
}

export const reviewLearningService = lazyService(() => ReviewLearningService.getInstance());
