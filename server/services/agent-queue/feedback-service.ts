import { getErrorMessage } from "../../lib/errors";
import { BaseService } from "../../lib/base-service";
import { db } from "../../db";
import { agentFeedback as fbTable } from "@shared/schema";
import { eq } from "drizzle-orm";

interface FeedbackEntry {
  id: string;
  jobId: string;
  projectId: string;
  rating: "positive" | "negative";
  comment?: string;
  createdAt: number;
}

export class FeedbackService extends BaseService {
  private entries: FeedbackEntry[] = [];
  private loaded = false;

  constructor() {
    super("FeedbackService");
  }

  destroy(): void {
    this.entries = [];
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    try {
      if (!db) { this.loaded = true; return; }
      const rows = await db.select().from(fbTable);
      this.entries = rows.map(r => ({
        id: r.id,
        jobId: r.jobId,
        projectId: r.projectId,
        rating: r.rating as "positive" | "negative",
        comment: r.comment ?? undefined,
        createdAt: r.createdAt,
      }));
      this.loaded = true;
      this.log("Feedback loaded from database", { count: this.entries.length });
    } catch (err) {
      this.loaded = true;
      this.logWarn("Failed to load feedback from database, will use in-memory only", { error: getErrorMessage(err) });
    }
  }

  async submit(jobId: string, projectId: string, rating: "positive" | "negative", comment?: string): Promise<FeedbackEntry> {
    await this.ensureLoaded();

    const existing = this.entries.find(e => e.jobId === jobId);
    if (existing) {
      existing.rating = rating;
      existing.comment = comment;
      this.persistEntry(existing);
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
    this.persistEntry(entry);
    this.log("Feedback submitted", { jobId, projectId, rating });
    return entry;
  }

  private persistEntry(entry: FeedbackEntry): void {
    if (!db) return;
    db.insert(fbTable).values({
      id: entry.id,
      jobId: entry.jobId,
      projectId: entry.projectId,
      rating: entry.rating,
      comment: entry.comment ?? null,
      createdAt: entry.createdAt,
    }).onConflictDoUpdate({
      target: fbTable.id,
      set: { rating: entry.rating, comment: entry.comment ?? null },
    }).catch(err =>
      this.logWarn("Failed to persist feedback", { error: getErrorMessage(err) })
    );
  }

  async getForJob(jobId: string): Promise<FeedbackEntry | undefined> {
    await this.ensureLoaded();
    return this.entries.find(e => e.jobId === jobId);
  }

  async getForProject(projectId: string): Promise<FeedbackEntry[]> {
    await this.ensureLoaded();
    return this.entries.filter(e => e.projectId === projectId);
  }

  async getStats(): Promise<{ total: number; positive: number; negative: number; positiveRate: number }> {
    await this.ensureLoaded();
    const total = this.entries.length;
    const positive = this.entries.filter(e => e.rating === "positive").length;
    const negative = total - positive;
    return { total, positive, negative, positiveRate: total > 0 ? Math.round((positive / total) * 100) : 0 };
  }

  async getRecentFeedback(limit: number = 20): Promise<FeedbackEntry[]> {
    await this.ensureLoaded();
    return this.entries.slice(-limit).reverse();
  }
}

export const feedbackService = new FeedbackService();
