import logger from "../lib/logger";
import { BaseService } from "../lib/base-service";

export interface GenerationStatus {
  projectId: string;
  status: "generating" | "idle" | "error" | "completed";
  phase: string | null;
  startedAt: number | null;
  completedAt: number | null;
  prompt: string | null;
  error: string | null;
}

class GenerationTrackerService extends BaseService {
  private activeGenerations = new Map<string, GenerationStatus>();

  constructor() { super("GenerationTrackerService"); }

  destroy(): void {
    this.activeGenerations.clear();
  }

  start(projectId: string, prompt: string): void {
    this.activeGenerations.set(projectId, {
      projectId,
      status: "generating",
      phase: "Starting...",
      startedAt: Date.now(),
      completedAt: null,
      prompt: prompt.slice(0, 200),
      error: null,
    });
    logger.info(`Generation started for project ${projectId}`);
  }

  updatePhase(projectId: string, phase: string): void {
    const entry = this.activeGenerations.get(projectId);
    if (entry) {
      entry.phase = phase;
    }
  }

  complete(projectId: string): void {
    const entry = this.activeGenerations.get(projectId);
    if (entry) {
      entry.status = "completed";
      entry.completedAt = Date.now();
      entry.phase = null;
      setTimeout(() => {
        const current = this.activeGenerations.get(projectId);
        if (current?.status === "completed") {
          this.activeGenerations.set(projectId, {
            ...current,
            status: "idle",
          });
        }
      }, 5000);
    }
  }

  fail(projectId: string, error: string): void {
    const entry = this.activeGenerations.get(projectId);
    if (entry) {
      entry.status = "error";
      entry.error = error;
      entry.completedAt = Date.now();
      entry.phase = null;
    }
  }

  getStatus(projectId: string): GenerationStatus {
    return this.activeGenerations.get(projectId) || {
      projectId,
      status: "idle",
      phase: null,
      startedAt: null,
      completedAt: null,
      prompt: null,
      error: null,
    };
  }

  getAllStatuses(): GenerationStatus[] {
    return Array.from(this.activeGenerations.values());
  }

  getActiveCount(): number {
    return Array.from(this.activeGenerations.values())
      .filter(g => g.status === "generating").length;
  }
}

export const generationTracker = new GenerationTrackerService();
