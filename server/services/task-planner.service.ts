import { BaseService } from "../lib/base-service";
import { getActiveLLMClient, LLM_DEFAULTS } from "../llm-client";
import { storage } from "../storage";
import { getErrorMessage } from "../lib/errors";
import { safeParseJSON } from "./orchestrator/json-parser";
import { llmTaskPlanResponseSchema } from "../lib/llm-response-schemas";
import { TASK_PLANNER_SYSTEM, JSON_ASSISTANT_SYSTEM } from "../prompts/assistants";
import type { SSEConnection } from "../lib/sse";
import type { ProjectTask } from "@shared/schema";

export interface PlanningJob {
  taskId: string;
  projectId: string;
  status: "queued" | "planning" | "completed" | "failed";
  startedAt?: number;
  completedAt?: number;
  error?: string;
}

class TaskPlannerService extends BaseService {
  private activeJobs = new Map<string, PlanningJob>();
  private sseConnections = new Map<string, Set<SSEConnection>>();
  private abortControllers = new Map<string, AbortController>();

  constructor() {
    super("TaskPlannerService");
  }

  destroy(): void {
    for (const [taskId] of this.abortControllers) {
      this.cancelPlanning(taskId);
    }
  }

  addSSEConnection(projectId: string, conn: SSEConnection): void {
    if (!this.sseConnections.has(projectId)) {
      this.sseConnections.set(projectId, new Set());
    }
    this.sseConnections.get(projectId)!.add(conn);
    conn.onClose(() => {
      this.sseConnections.get(projectId)?.delete(conn);
    });
  }

  private broadcast(projectId: string, event: string, data: unknown): void {
    const conns = this.sseConnections.get(projectId);
    if (!conns) return;
    for (const conn of conns) {
      if (conn.isConnected()) {
        conn.send(event, data);
      } else {
        conns.delete(conn);
      }
    }
  }

  getActiveJobs(): PlanningJob[] {
    return Array.from(this.activeJobs.values());
  }

  getJob(taskId: string): PlanningJob | undefined {
    return this.activeJobs.get(taskId);
  }

  cancelPlanning(taskId: string): boolean {
    const controller = this.abortControllers.get(taskId);
    if (controller) {
      controller.abort();
      this.abortControllers.delete(taskId);
    }
    const job = this.activeJobs.get(taskId);
    if (job && (job.status === "queued" || job.status === "planning")) {
      job.status = "failed";
      job.error = "Cancelled";
      job.completedAt = Date.now();
      return true;
    }
    return false;
  }

  async planUnplannedTasks(projectId: string): Promise<void> {
    try {
      const tasks = await storage.getProjectTasks(projectId);
      const draftTasks = tasks.filter(
        (t) => t.status === "draft" && !this.activeJobs.has(t.id)
      );
      for (const task of draftTasks) {
        this.planTask(projectId, task.id).catch((err) => {
          this.logger.warn("Background planning failed for task", {
            taskId: task.id,
            error: getErrorMessage(err),
          });
        });
      }
      if (draftTasks.length > 0) {
        this.logger.info("Auto-triggered background planning", {
          projectId,
          count: draftTasks.length,
        });
      }
    } catch (err) {
      this.logger.warn("Failed to check for unplanned tasks", {
        projectId,
        error: getErrorMessage(err),
      });
    }
  }

  async planTask(projectId: string, taskId: string): Promise<void> {
    const task = await storage.getProjectTask(taskId);
    if (!task) {
      this.logger.warn("Task not found for planning", { taskId });
      return;
    }

    const project = await storage.getProject(projectId);
    if (!project) {
      this.logger.warn("Project not found for planning", { projectId });
      return;
    }

    const job: PlanningJob = {
      taskId,
      projectId,
      status: "planning",
      startedAt: Date.now(),
    };
    this.activeJobs.set(taskId, job);

    const abortController = new AbortController();
    this.abortControllers.set(taskId, abortController);

    await storage.updateProjectTask(taskId, { status: "planning" });
    this.broadcast(projectId, "planning_started", { taskId, title: task.title });

    try {
      const client = getActiveLLMClient();
      if (!client) {
        throw new Error("No LLM client available");
      }

      const codeContext = this.buildCodeContext(project);
      const userPrompt = this.buildPlanningPrompt(task, codeContext);

      const response = await client.chat.completions.create({
        model: LLM_DEFAULTS.model,
        messages: [
          { role: "system", content: TASK_PLANNER_SYSTEM },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.3,
        max_tokens: 4096,
      });

      if (abortController.signal.aborted) {
        return;
      }

      const content = response.choices?.[0]?.message?.content ?? "";
      this.broadcast(projectId, "planning_progress", {
        taskId,
        title: task.title,
        phase: "parsing",
      });

      const parsed = safeParseJSON(content, llmTaskPlanResponseSchema);

      if (parsed.success) {
        const instructions = parsed.data;
        await storage.updateProjectTask(taskId, {
          status: "planned",
          aiInstructions: instructions,
        });
        job.status = "completed";
        job.completedAt = Date.now();
        this.broadcast(projectId, "planning_complete", {
          taskId,
          title: task.title,
          instructions,
        });
        this.logger.info("Task planning completed", { taskId, steps: instructions.steps?.length ?? 0 });
      } else {
        throw new Error(`Failed to parse LLM planning response: ${parsed.error}`);
      }
    } catch (err) {
      if (abortController.signal.aborted) return;

      const errorMsg = getErrorMessage(err);
      job.status = "failed";
      job.error = errorMsg;
      job.completedAt = Date.now();

      await storage.updateProjectTask(taskId, { status: "draft" });
      this.broadcast(projectId, "planning_failed", {
        taskId,
        title: task.title,
        error: errorMsg,
      });
      this.logger.error("Task planning failed", { taskId, error: errorMsg });
    } finally {
      this.abortControllers.delete(taskId);
      setTimeout(() => this.activeJobs.delete(taskId), 60_000);
    }
  }

  private buildCodeContext(project: { generatedCode?: string; generatedFiles?: any[]; name: string }): string {
    const parts: string[] = [];
    parts.push(`Project: ${project.name}`);

    if (project.generatedFiles && Array.isArray(project.generatedFiles) && project.generatedFiles.length > 0) {
      parts.push(`\nExisting files (${project.generatedFiles.length}):`);
      for (const file of project.generatedFiles.slice(0, 10)) {
        const preview = typeof file.content === "string"
          ? file.content.slice(0, 500)
          : "";
        parts.push(`\n--- ${file.path || file.name || "unknown"} ---\n${preview}`);
      }
    } else if (project.generatedCode) {
      parts.push(`\nExisting code:\n${project.generatedCode.slice(0, 3000)}`);
    }

    return parts.join("\n");
  }

  private buildPlanningPrompt(task: ProjectTask, codeContext: string): string {
    return `TASK TO PLAN:
Title: ${task.title}
Description: ${task.description || "(no description)"}

CURRENT PROJECT STATE:
${codeContext}

Generate detailed build instructions for implementing this task. Reference specific files and components from the existing project where applicable.`;
  }
}

export const taskPlannerService = new TaskPlannerService();
