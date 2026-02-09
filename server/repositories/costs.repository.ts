import { db } from "../db";
import { agentCosts } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import logger from "../lib/logger";

type CostInsert = typeof agentCosts.$inferInsert;
type CostSelect = typeof agentCosts.$inferSelect;

export class CostsRepository {
  async create(entry: CostInsert): Promise<CostSelect | null> {
    if (!db) return null;
    try {
      const [result] = await db.insert(agentCosts).values(entry).returning();
      logger.db("Cost entry created", { id: result.id });
      return result;
    } catch (err) {
      logger.error("Failed to create cost entry", { error: err instanceof Error ? err.message : String(err) });
      return null;
    }
  }

  async findByJobId(jobId: string): Promise<CostSelect | null> {
    if (!db) return null;
    try {
      const [result] = await db.select().from(agentCosts).where(eq(agentCosts.jobId, jobId)).limit(1);
      return result ?? null;
    } catch (err) {
      logger.error("Failed to find cost by jobId", { jobId, error: err instanceof Error ? err.message : String(err) });
      return null;
    }
  }

  async getTotalCost(): Promise<number> {
    if (!db) return 0;
    try {
      const rows = await db
        .select({ total: sql<number>`COALESCE(SUM(CAST(${agentCosts.estimatedCostUsd} AS NUMERIC)), 0)` })
        .from(agentCosts);
      return Math.round(Number(rows[0]?.total ?? 0) * 10000) / 10000;
    } catch (err) {
      logger.error("Failed to get total cost", { error: err instanceof Error ? err.message : String(err) });
      return 0;
    }
  }

  async getSummary(): Promise<{ totalJobs: number; totalCostUsd: number; costByModel: Record<string, number> }> {
    if (!db) return { totalJobs: 0, totalCostUsd: 0, costByModel: {} };
    try {
      const rows = await db
        .select({
          model: agentCosts.model,
          count: sql<number>`count(*)`,
          cost: sql<number>`COALESCE(SUM(CAST(${agentCosts.estimatedCostUsd} AS NUMERIC)), 0)`,
        })
        .from(agentCosts)
        .groupBy(agentCosts.model);

      let totalJobs = 0;
      let totalCostUsd = 0;
      const costByModel: Record<string, number> = {};
      for (const row of rows) {
        const count = Number(row.count);
        const cost = Math.round(Number(row.cost) * 10000) / 10000;
        totalJobs += count;
        totalCostUsd += cost;
        costByModel[row.model] = cost;
      }
      return { totalJobs, totalCostUsd: Math.round(totalCostUsd * 10000) / 10000, costByModel };
    } catch (err) {
      logger.error("Failed to get cost summary", { error: err instanceof Error ? err.message : String(err) });
      return { totalJobs: 0, totalCostUsd: 0, costByModel: {} };
    }
  }
}

export const costsRepository = new CostsRepository();
