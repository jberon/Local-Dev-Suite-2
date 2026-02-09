import { db } from "../db";
import { webhookDeliveries } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import logger from "../lib/logger";

type WebhookInsert = typeof webhookDeliveries.$inferInsert;
type WebhookSelect = typeof webhookDeliveries.$inferSelect;
export class WebhooksRepository {
  async create(delivery: WebhookInsert): Promise<WebhookSelect | null> {
    if (!db) return null;
    try {
      const [result] = await db.insert(webhookDeliveries).values(delivery).returning();
      logger.db("Webhook delivery created", { id: result.id });
      return result;
    } catch (err) {
      logger.error("Failed to create webhook delivery", { error: err instanceof Error ? err.message : String(err) });
      return null;
    }
  }

  async findPending(): Promise<WebhookSelect[]> {
    if (!db) return [];
    try {
      return await db.select().from(webhookDeliveries).where(eq(webhookDeliveries.status, "pending"));
    } catch (err) {
      logger.error("Failed to find pending webhooks", { error: err instanceof Error ? err.message : String(err) });
      return [];
    }
  }

  async markDelivered(id: string): Promise<boolean> {
    if (!db) return false;
    try {
      const [updated] = await db
        .update(webhookDeliveries)
        .set({ status: "delivered", lastAttemptAt: Date.now() })
        .where(eq(webhookDeliveries.id, id))
        .returning();
      return !!updated;
    } catch (err) {
      logger.error("Failed to mark webhook delivered", { id, error: err instanceof Error ? err.message : String(err) });
      return false;
    }
  }

  async markFailed(id: string, error: string): Promise<boolean> {
    if (!db) return false;
    try {
      const [updated] = await db
        .update(webhookDeliveries)
        .set({ status: "failed", lastError: error, lastAttemptAt: Date.now() })
        .where(eq(webhookDeliveries.id, id))
        .returning();
      return !!updated;
    } catch (err) {
      logger.error("Failed to mark webhook failed", { id, error: err instanceof Error ? err.message : String(err) });
      return false;
    }
  }

  async getStats(): Promise<{ total: number; pending: number; delivered: number; failed: number }> {
    const empty = { total: 0, pending: 0, delivered: 0, failed: 0 };
    if (!db) return empty;
    try {
      const rows = await db.select({
        total: sql<number>`count(*)`,
        pending: sql<number>`count(*) filter (where ${webhookDeliveries.status} = 'pending')`,
        delivered: sql<number>`count(*) filter (where ${webhookDeliveries.status} = 'delivered')`,
        failed: sql<number>`count(*) filter (where ${webhookDeliveries.status} = 'failed')`,
      }).from(webhookDeliveries);
      const r = rows[0];
      return { total: Number(r?.total ?? 0), pending: Number(r?.pending ?? 0), delivered: Number(r?.delivered ?? 0), failed: Number(r?.failed ?? 0) };
    } catch (err) {
      logger.error("Failed to get webhook stats", { error: err instanceof Error ? err.message : String(err) });
      return empty;
    }
  }
}

export const webhooksRepository = new WebhooksRepository();
