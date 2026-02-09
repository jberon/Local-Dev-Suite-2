import logger from "../../lib/logger";
import type { AgentJob } from "@shared/agent-types";

export interface DeadLetterEntry {
  job: AgentJob;
  failureReason: string;
  exhaustedAt: number;
  retryCount: number;
}

export class DeadLetterQueue {
  private entries: DeadLetterEntry[] = [];
  private readonly maxEntries = 100;

  add(job: AgentJob, failureReason: string): void {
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
    logger.warn("Job moved to dead letter queue", {
      jobId: job.id,
      projectId: job.projectId,
      retryCount: job.retryCount,
      failureReason: failureReason.slice(0, 200),
    });
  }

  getAll(): DeadLetterEntry[] {
    return [...this.entries];
  }

  getByProject(projectId: string): DeadLetterEntry[] {
    return this.entries.filter(e => e.job.projectId === projectId);
  }

  remove(jobId: string): boolean {
    const idx = this.entries.findIndex(e => e.job.id === jobId);
    if (idx >= 0) {
      this.entries.splice(idx, 1);
      return true;
    }
    return false;
  }

  getEntry(jobId: string): DeadLetterEntry | undefined {
    return this.entries.find(e => e.job.id === jobId);
  }

  clear(): number {
    const count = this.entries.length;
    this.entries = [];
    return count;
  }

  size(): number {
    return this.entries.length;
  }

  get length(): number {
    return this.entries.length;
  }
}

export const deadLetterQueue = new DeadLetterQueue();
