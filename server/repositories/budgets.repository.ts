import { db } from "../db";
import { projectBudgets } from "@shared/schema";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import logger from "../lib/logger";

type BudgetSelect = typeof projectBudgets.$inferSelect;

export class BudgetsRepository {
  async findByProjectId(projectId: string): Promise<BudgetSelect | null> {
    if (!db) return null;
    try {
      const [result] = await db.select().from(projectBudgets).where(eq(projectBudgets.projectId, projectId)).limit(1);
      return result ?? null;
    } catch (err) {
      logger.error("Failed to find budget", { projectId, error: err instanceof Error ? err.message : String(err) });
      return null;
    }
  }

  async upsert(projectId: string, budget: { tokenLimit?: number | null; costLimit?: number | null }): Promise<BudgetSelect | null> {
    if (!db) return null;
    try {
      const now = Date.now();
      const existing = await this.findByProjectId(projectId);
      if (existing) {
        const [updated] = await db
          .update(projectBudgets)
          .set({ tokenLimit: budget.tokenLimit ?? existing.tokenLimit, costLimit: budget.costLimit ?? existing.costLimit, updatedAt: now })
          .where(eq(projectBudgets.projectId, projectId))
          .returning();
        return updated ?? null;
      }
      const [created] = await db.insert(projectBudgets).values({
        id: randomUUID(),
        projectId,
        tokenLimit: budget.tokenLimit ?? null,
        costLimit: budget.costLimit ?? null,
        createdAt: now,
        updatedAt: now,
      }).returning();
      logger.db("Budget created", { projectId });
      return created ?? null;
    } catch (err) {
      logger.error("Failed to upsert budget", { projectId, error: err instanceof Error ? err.message : String(err) });
      return null;
    }
  }

  async checkBudget(projectId: string, usage: { tokensUsed: number; costUsed: number }): Promise<{ withinBudget: boolean; tokenPercent: number; costPercent: number }> {
    const budget = await this.findByProjectId(projectId);
    if (!budget) return { withinBudget: true, tokenPercent: 0, costPercent: 0 };
    const tokenPercent = budget.tokenLimit ? Math.min(100, Math.round((usage.tokensUsed / budget.tokenLimit) * 100)) : 0;
    const costPercent = budget.costLimit ? Math.min(100, Math.round((usage.costUsed / budget.costLimit) * 100)) : 0;
    return { withinBudget: Math.max(tokenPercent, costPercent) < 100, tokenPercent, costPercent };
  }
}

export const budgetsRepository = new BudgetsRepository();
