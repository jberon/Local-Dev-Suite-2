import { db } from "../db";
import { deadLetterEntries } from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import logger from "../lib/logger";

type DLQInsert = typeof deadLetterEntries.$inferInsert;
type DLQSelect = typeof deadLetterEntries.$inferSelect;

export class DeadLetterRepository {
  async create(entry: DLQInsert): Promise<DLQSelect | null> {
    if (!db) return null;
    try {
      const [result] = await db.insert(deadLetterEntries).values(entry).returning();
      logger.db("Dead letter entry created", { id: result.id });
      return result;
    } catch (err) {
      logger.error("Failed to create dead letter entry", { error: err instanceof Error ? err.message : String(err) });
      return null;
    }
  }

  async findById(id: string): Promise<DLQSelect | null> {
    if (!db) return null;
    try {
      const [result] = await db.select().from(deadLetterEntries).where(eq(deadLetterEntries.id, id)).limit(1);
      return result ?? null;
    } catch (err) {
      logger.error("Failed to find dead letter entry", { id, error: err instanceof Error ? err.message : String(err) });
      return null;
    }
  }

  async findAll(limit = 100): Promise<DLQSelect[]> {
    if (!db) return [];
    try {
      return await db.select().from(deadLetterEntries).orderBy(desc(deadLetterEntries.exhaustedAt)).limit(limit);
    } catch (err) {
      logger.error("Failed to find dead letter entries", { error: err instanceof Error ? err.message : String(err) });
      return [];
    }
  }

  async markRetried(id: string): Promise<boolean> {
    if (!db) return false;
    try {
      const [updated] = await db
        .update(deadLetterEntries)
        .set({ retryCount: 0 })
        .where(eq(deadLetterEntries.id, id))
        .returning();
      return !!updated;
    } catch (err) {
      logger.error("Failed to mark dead letter as retried", { id, error: err instanceof Error ? err.message : String(err) });
      return false;
    }
  }

  async remove(id: string): Promise<boolean> {
    if (!db) return false;
    try {
      const deleted = await db.delete(deadLetterEntries).where(eq(deadLetterEntries.id, id)).returning();
      return deleted.length > 0;
    } catch (err) {
      logger.error("Failed to remove dead letter entry", { id, error: err instanceof Error ? err.message : String(err) });
      return false;
    }
  }
}

export const deadLetterRepository = new DeadLetterRepository();
