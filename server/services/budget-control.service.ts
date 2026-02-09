import { db } from "../db";
import { projectBudgets, agentCosts } from "@shared/schema";
import { agentJobs } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "crypto";
import logger from "../lib/logger";
import type { BudgetStatus } from "@shared/schema";
import { getErrorMessage } from "../lib/errors";
import { BaseService } from "../lib/base-service";

export class BudgetControlService extends BaseService {
  constructor() { super("BudgetControlService"); }

  destroy(): void {}

  async checkBudget(projectId: string): Promise<BudgetStatus> {
    const limits = await this.getLimits(projectId);
    const usage = await this.getUsage(projectId);

    const tokenLimit = limits?.tokenLimit ?? null;
    const costLimit = limits?.costLimit ?? null;
    const tokensUsed = usage.tokensUsed;
    const costUsed = usage.costUsed;

    const tokenPercent = tokenLimit ? Math.min(100, Math.round((tokensUsed / tokenLimit) * 100)) : 0;
    const costPercent = costLimit ? Math.min(100, Math.round((costUsed / costLimit) * 100)) : 0;

    const maxPercent = Math.max(tokenPercent, costPercent);

    let warningLevel: BudgetStatus["warningLevel"] = "none";
    if (maxPercent >= 100) warningLevel = "exceeded";
    else if (maxPercent >= 95) warningLevel = "critical";
    else if (maxPercent >= 80) warningLevel = "warning";

    const withinBudget = maxPercent < 100;

    return {
      withinBudget,
      tokensUsed,
      tokenLimit,
      costUsed,
      costLimit,
      tokenPercent,
      costPercent,
      warningLevel,
    };
  }

  async getLimits(projectId: string) {
    if (!db) return null;
    try {
      const rows = await db
        .select()
        .from(projectBudgets)
        .where(eq(projectBudgets.projectId, projectId))
        .limit(1);
      return rows[0] ?? null;
    } catch (e: unknown) {
      this.logWarn("Failed to fetch project budget", { projectId, error: getErrorMessage(e) });
      return null;
    }
  }

  async getUsage(projectId: string): Promise<{ tokensUsed: number; costUsed: number }> {
    if (!db) return { tokensUsed: 0, costUsed: 0 };

    try {
      const tokenRows = await db
        .select({
          total: sql<number>`COALESCE(SUM(${agentJobs.tokensUsed}), 0)`,
        })
        .from(agentJobs)
        .where(eq(agentJobs.projectId, projectId));

      const tokensUsed = Number(tokenRows[0]?.total ?? 0);

      const costRows = await db
        .select({
          total: sql<number>`COALESCE(SUM(CAST(${agentCosts.estimatedCostUsd} AS NUMERIC)), 0)`,
        })
        .from(agentCosts)
        .innerJoin(agentJobs, eq(agentCosts.jobId, agentJobs.id))
        .where(eq(agentJobs.projectId, projectId));

      const costUsed = Math.round(Number(costRows[0]?.total ?? 0) * 10000) / 10000;

      return { tokensUsed, costUsed };
    } catch (err) {
      logger.warn("Failed to get usage for budget check", {
        projectId,
        error: err instanceof Error ? err.message : String(err),
      });
      return { tokensUsed: 0, costUsed: 0 };
    }
  }

  async setLimits(
    projectId: string,
    tokenLimit: number | null,
    costLimit: number | null
  ): Promise<void> {
    if (!db) return;

    const now = Date.now();
    const existing = await this.getLimits(projectId);

    if (existing) {
      await db
        .update(projectBudgets)
        .set({
          tokenLimit,
          costLimit,
          updatedAt: now,
        })
        .where(eq(projectBudgets.projectId, projectId));
    } else {
      await db.insert(projectBudgets).values({
        id: randomUUID(),
        projectId,
        tokenLimit,
        costLimit,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
}

export const budgetControlService = new BudgetControlService();
