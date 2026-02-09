import { db } from "../db";
import { agentFeedback } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import logger from "../lib/logger";

type FeedbackInsert = typeof agentFeedback.$inferInsert;
type FeedbackSelect = typeof agentFeedback.$inferSelect;

export class FeedbackRepository {
  async create(entry: FeedbackInsert): Promise<FeedbackSelect | null> {
    if (!db) return null;
    try {
      const [result] = await db.insert(agentFeedback).values(entry).returning();
      logger.db("Feedback created", { id: result.id });
      return result;
    } catch (err) {
      logger.error("Failed to create feedback", { error: err instanceof Error ? err.message : String(err) });
      return null;
    }
  }

  async findByJobId(jobId: string): Promise<FeedbackSelect | null> {
    if (!db) return null;
    try {
      const [result] = await db.select().from(agentFeedback).where(eq(agentFeedback.jobId, jobId)).limit(1);
      return result ?? null;
    } catch (err) {
      logger.error("Failed to find feedback by jobId", { jobId, error: err instanceof Error ? err.message : String(err) });
      return null;
    }
  }

  async findByProjectId(projectId: string): Promise<FeedbackSelect[]> {
    if (!db) return [];
    try {
      return await db.select().from(agentFeedback).where(eq(agentFeedback.projectId, projectId));
    } catch (err) {
      logger.error("Failed to find feedback by projectId", { projectId, error: err instanceof Error ? err.message : String(err) });
      return [];
    }
  }

  async getStats(): Promise<{ total: number; positive: number; negative: number; positiveRate: number }> {
    if (!db) return { total: 0, positive: 0, negative: 0, positiveRate: 0 };
    try {
      const rows = await db
        .select({
          total: sql<number>`count(*)`,
          positive: sql<number>`count(*) filter (where ${agentFeedback.rating} = 'positive')`,
        })
        .from(agentFeedback);
      const total = Number(rows[0]?.total ?? 0);
      const positive = Number(rows[0]?.positive ?? 0);
      const negative = total - positive;
      return { total, positive, negative, positiveRate: total > 0 ? Math.round((positive / total) * 100) : 0 };
    } catch (err) {
      logger.error("Failed to get feedback stats", { error: err instanceof Error ? err.message : String(err) });
      return { total: 0, positive: 0, negative: 0, positiveRate: 0 };
    }
  }
}

export const feedbackRepository = new FeedbackRepository();
