import { getErrorMessage } from "../../lib/errors";
import { BaseService } from "../../lib/base-service";
import { db } from "../../db";
import { agentJobs as agentJobsTable } from "@shared/schema";
import { inArray } from "drizzle-orm";
import type { AgentJob } from "@shared/agent-types";

export class JobPersistenceService extends BaseService {
  constructor() {
    super("JobPersistenceService");
  }

  destroy(): void { }

  async persistJobToDb(job: AgentJob): Promise<void> {
    try {
      if (!db) throw new Error("Database not initialized");
      await db.insert(agentJobsTable).values({
        id: job.id,
        projectId: job.projectId,
        projectName: job.projectName,
        prompt: job.prompt,
        status: job.status,
        priority: job.priority,
        queuedAt: job.queuedAt,
        startedAt: job.startedAt,
        completedAt: job.completedAt,
        slotId: job.slotId,
        model: job.model,
        error: job.error,
        tokensUsed: job.tokensUsed,
        phase: job.phase,
        progress: job.progress,
        complexityScore: job.complexityScore,
        retryCount: job.retryCount,
        maxRetries: job.maxRetries,
        preferredModel: job.preferredModel,
      }).onConflictDoUpdate({
        target: agentJobsTable.id,
        set: {
          status: job.status,
          priority: job.priority,
          startedAt: job.startedAt,
          completedAt: job.completedAt,
          slotId: job.slotId,
          model: job.model,
          error: job.error,
          tokensUsed: job.tokensUsed,
          phase: job.phase,
          progress: job.progress,
          retryCount: job.retryCount,
        },
      });
    } catch (err) {
      this.logError(`Failed to persist job ${job.id}: ${getErrorMessage(err)}`);
    }
  }

  async restoreJobsFromDb(): Promise<AgentJob[]> {
    try {
      if (!db) throw new Error("Database not initialized");
      const rows = await db.select().from(agentJobsTable)
        .where(inArray(agentJobsTable.status, ["queued", "running", "paused"]));

      const jobs: AgentJob[] = [];
      for (const row of rows) {
        const job: AgentJob = {
          id: row.id,
          projectId: row.projectId,
          projectName: row.projectName,
          prompt: row.prompt,
          status: row.status === "running" ? "queued" : row.status as AgentJob["status"],
          priority: row.priority,
          queuedAt: row.queuedAt,
          startedAt: null,
          completedAt: null,
          slotId: null,
          model: null,
          error: null,
          tokensUsed: 0,
          streamChunks: [],
          phase: "Restored from save",
          estimatedTimeMs: null,
          progress: 0,
          complexityScore: row.complexityScore,
          preferredModel: row.preferredModel,
          retryCount: row.retryCount,
          maxRetries: row.maxRetries,
        };
        jobs.push(job);
      }

      return jobs;
    } catch (err) {
      this.logError(`Failed to restore jobs from database: ${getErrorMessage(err)}`);
      return [];
    }
  }

  async saveAllJobsToDb(jobs: Iterable<AgentJob>): Promise<number> {
    let saved = 0;
    for (const job of Array.from(jobs)) {
      await this.persistJobToDb(job);
      saved++;
    }
    this.log(`Saved ${saved} jobs to database`);
    return saved;
  }
}
