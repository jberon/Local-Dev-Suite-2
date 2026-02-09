import logger from "../../lib/logger";
import { db } from "../../db";

interface FeedbackEntry {
  id: string;
  jobId: string;
  projectId: string;
  rating: "positive" | "negative";
  comment?: string;
  createdAt: number;
}

export class FeedbackService {
  private entries: FeedbackEntry[] = [];

  submit(jobId: string, projectId: string, rating: "positive" | "negative", comment?: string): FeedbackEntry {
    const existing = this.entries.find(e => e.jobId === jobId);
    if (existing) {
      existing.rating = rating;
      existing.comment = comment;
      return existing;
    }

    const entry: FeedbackEntry = {
      id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      jobId,
      projectId,
      rating,
      comment,
      createdAt: Date.now(),
    };
    this.entries.push(entry);
    logger.info("Feedback submitted", { jobId, projectId, rating });
    return entry;
  }

  getForJob(jobId: string): FeedbackEntry | undefined {
    return this.entries.find(e => e.jobId === jobId);
  }

  getForProject(projectId: string): FeedbackEntry[] {
    return this.entries.filter(e => e.projectId === projectId);
  }

  getStats(): { total: number; positive: number; negative: number; positiveRate: number } {
    const total = this.entries.length;
    const positive = this.entries.filter(e => e.rating === "positive").length;
    const negative = total - positive;
    return { total, positive, negative, positiveRate: total > 0 ? Math.round((positive / total) * 100) : 0 };
  }
}

export const feedbackService = new FeedbackService();
