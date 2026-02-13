import { getErrorMessage } from "../../lib/errors";
import { BaseService } from "../../lib/base-service";
import { db } from "../../db";
import { deadLetterEntries as dlqTable } from "@shared/schema";
import { eq, lt } from "drizzle-orm";
import type { AgentJob } from "@shared/agent-types";

export interface DeadLetterEntry {
  job: AgentJob;
  failureReason: string;
  exhaustedAt: number;
  retryCount: number;
}

export class DeadLetterQueue extends BaseService {
  private entries: DeadLetterEntry[] = [];
  private readonly maxEntries = 100;
  private loaded = false;
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor() {
    super("DeadLetterQueue");
    this.startCleanupTimer();
  }

  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.entries = [];
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    try {
      if (!db) { this.loaded = true; return; }
      const rows = await db.select().from(dlqTable);
      this.entries = rows.map(r => ({
        job: (r.jobData as AgentJob) || {
          id: r.jobId,
          projectId: r.projectId,
          projectName: r.projectName,
          prompt: r.prompt,
          status: "failed" as const,
          createdAt: r.exhaustedAt,
          priority: 5,
          complexityScore: 0,
          retryCount: r.retryCount,
          maxRetries: 3,
          tokensUsed: 0,
          progress: 0,
          phase: "Failed",
        },
        failureReason: r.failureReason,
        exhaustedAt: r.exhaustedAt,
        retryCount: r.retryCount,
      }));
      this.loaded = true;
      this.log("Dead letter queue loaded from database", { count: this.entries.length });
    } catch (err) {
      this.loaded = true;
      this.logWarn("Failed to load dead letter queue from database, will use in-memory only", { error: getErrorMessage(err) });
    }
  }

  async add(job: AgentJob, failureReason: string): Promise<void> {
    await this.ensureLoaded();
    const entry: DeadLetterEntry = {
      job: { ...job },
      failureReason,
      exhaustedAt: Date.now(),
      retryCount: job.retryCount,
    };
    this.entries.push(entry);
    if (this.entries.length > this.maxEntries) {
      this.entries = this.entries.slice(-this.maxEntries);
    }
    this.logWarn("Job moved to dead letter queue", {
      jobId: job.id,
      projectId: job.projectId,
      retryCount: job.retryCount,
      failureReason: failureReason.slice(0, 200),
    });
    this.persistEntry(entry);
  }

  private persistEntry(entry: DeadLetterEntry): void {
    if (!db) return;
    const id = `dlq_${entry.job.id}_${Date.now()}`;
    db.insert(dlqTable).values({
      id,
      jobId: entry.job.id,
      projectId: entry.job.projectId,
      projectName: entry.job.projectName,
      prompt: entry.job.prompt,
      failureReason: entry.failureReason,
      exhaustedAt: entry.exhaustedAt,
      retryCount: entry.retryCount,
      jobData: entry.job as unknown as Record<string, unknown>,
    }).catch(err =>
      this.logWarn("Failed to persist DLQ entry", { error: getErrorMessage(err) })
    );
  }

  async getAll(): Promise<DeadLetterEntry[]> {
    await this.ensureLoaded();
    return [...this.entries];
  }

  async getByProject(projectId: string): Promise<DeadLetterEntry[]> {
    await this.ensureLoaded();
    return this.entries.filter(e => e.job.projectId === projectId);
  }

  async remove(jobId: string): Promise<boolean> {
    await this.ensureLoaded();
    const idx = this.entries.findIndex(e => e.job.id === jobId);
    if (idx >= 0) {
      this.entries.splice(idx, 1);
      if (db) {
        db.delete(dlqTable).where(eq(dlqTable.jobId, jobId)).catch(err =>
          this.logWarn("Failed to delete DLQ entry from database", { error: getErrorMessage(err) })
        );
      }
      return true;
    }
    return false;
  }

  async getEntry(jobId: string): Promise<DeadLetterEntry | undefined> {
    await this.ensureLoaded();
    return this.entries.find(e => e.job.id === jobId);
  }

  async clear(): Promise<number> {
    await this.ensureLoaded();
    const count = this.entries.length;
    this.entries = [];
    if (db) {
      db.delete(dlqTable).catch(err =>
        this.logWarn("Failed to clear DLQ from database", { error: getErrorMessage(err) })
      );
    }
    return count;
  }

  async size(): Promise<number> {
    await this.ensureLoaded();
    return this.entries.length;
  }

  get length(): number {
    return this.entries.length;
  }

  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanupOldEntries().catch(err =>
        this.logWarn("Failed to run periodic cleanup", { error: getErrorMessage(err) })
      );
    }, 3600000); // Run every hour (3600000ms)
  }

  async cleanupOldEntries(maxAgeDays: number = 7): Promise<number> {
    await this.ensureLoaded();
    const maxAgeMs = maxAgeDays * 86400000;
    const cutoffTime = Date.now() - maxAgeMs;
    
    const entriesToRemove = this.entries.filter(
      entry => entry.exhaustedAt < cutoffTime
    );
    
    const countRemoved = entriesToRemove.length;
    
    if (countRemoved > 0) {
      // Remove from in-memory store
      this.entries = this.entries.filter(
        entry => entry.exhaustedAt >= cutoffTime
      );
      
      if (db) {
        db.delete(dlqTable)
          .where(lt(dlqTable.exhaustedAt, cutoffTime))
          .then(() => this.log("Cleaned old entries from database", { count: countRemoved }))
          .catch(err =>
            this.logWarn("Failed to delete old entries from database", { 
              error: getErrorMessage(err),
              count: countRemoved 
            })
          );
      }
      
      this.log("Dead letter queue cleanup completed", {
        removedCount: countRemoved,
        maxAgeDays,
        remainingCount: this.entries.length
      });
    }
    
    return countRemoved;
  }
}

export const deadLetterQueue = new DeadLetterQueue();
