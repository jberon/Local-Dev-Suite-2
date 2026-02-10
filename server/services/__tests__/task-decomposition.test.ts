import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { taskDecompositionService } from "../task-decomposition.service";

describe("TaskDecompositionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getInstance", () => {
    it("returns a singleton", () => {
      expect(taskDecompositionService).toBeDefined();
    });
  });

  describe("decomposePrompt", () => {
    it("decomposes a full-stack app prompt", async () => {
      const task = await taskDecompositionService.decomposePrompt(
        "proj1",
        "Build a full-stack todo application with database"
      );
      expect(task.id).toMatch(/^task_/);
      expect(task.projectId).toBe("proj1");
      expect(task.strategy).toBe("full_stack_app");
      expect(task.subtasks.length).toBeGreaterThan(0);
      expect(task.status).toBe("pending");
      expect(task.executionOrder.length).toBe(task.subtasks.length);
      expect(task.progress.total).toBe(task.subtasks.length);
    });

    it("detects API service strategy", async () => {
      const task = await taskDecompositionService.decomposePrompt(
        "proj1",
        "Create a REST API backend with endpoints"
      );
      expect(task.strategy).toBe("api_service");
    });

    it("detects UI feature strategy", async () => {
      const task = await taskDecompositionService.decomposePrompt(
        "proj1",
        "Build a form component with validation"
      );
      expect(task.strategy).toBe("ui_feature");
    });

    it("detects database work strategy", async () => {
      const task = await taskDecompositionService.decomposePrompt(
        "proj1",
        "Create database schema and migration"
      );
      expect(task.strategy).toBe("database_work");
    });

    it("detects integration strategy", async () => {
      const task = await taskDecompositionService.decomposePrompt(
        "proj1",
        "Integrate with third-party payment API"
      );
      expect(["integration", "api_service"]).toContain(task.strategy);
    });

    it("detects refactor strategy", async () => {
      const task = await taskDecompositionService.decomposePrompt(
        "proj1",
        "Refactor the authentication module"
      );
      expect(task.strategy).toBe("refactor");
    });

    it("falls back to full_stack_app for unmatched prompts", async () => {
      const task = await taskDecompositionService.decomposePrompt(
        "proj1",
        "something completely random and unusual"
      );
      expect(task.strategy).toBe("full_stack_app");
    });

    it("creates subtasks with proper dependencies", async () => {
      const task = await taskDecompositionService.decomposePrompt(
        "proj1",
        "Build a full-stack app with database and API"
      );
      const dbSubtask = task.subtasks.find((s) => s.type === "database");
      const apiSubtask = task.subtasks.find((s) => s.type === "api_endpoint");
      if (dbSubtask && apiSubtask) {
        expect(apiSubtask.dependencies).toContain(dbSubtask.id);
      }
    });
  });

  describe("startTask", () => {
    it("starts a decomposed task", async () => {
      const task = await taskDecompositionService.decomposePrompt("proj1", "Build an app");
      await taskDecompositionService.startTask(task.id);
      const updated = taskDecompositionService.getTask(task.id);
      expect(updated?.status).toBe("running");
    });

    it("throws for non-existent task", async () => {
      await expect(taskDecompositionService.startTask("nonexistent")).rejects.toThrow();
    });
  });

  describe("executeNextSubtask", () => {
    it("executes the next subtask with success", async () => {
      const task = await taskDecompositionService.decomposePrompt("proj1", "Build a UI component");
      await taskDecompositionService.startTask(task.id);

      const executor = vi.fn().mockResolvedValue({
        success: true,
        output: "done",
        artifacts: [],
        errors: [],
        metrics: { tokensUsed: 100, timeMs: 50 },
      });

      const result = await taskDecompositionService.executeNextSubtask(task.id, executor);
      expect(result).toBeTruthy();
      expect(result?.result.success).toBe(true);
    });

    it("returns null for non-running task", async () => {
      const result = await taskDecompositionService.executeNextSubtask(
        "nonexistent",
        vi.fn()
      );
      expect(result).toBeNull();
    });

    it("handles failed subtask with retry", async () => {
      const task = await taskDecompositionService.decomposePrompt("proj1", "Build a component");
      await taskDecompositionService.startTask(task.id);

      const executor = vi.fn().mockResolvedValue({
        success: false,
        output: "",
        artifacts: [],
        errors: ["failed"],
        metrics: { tokensUsed: 10, timeMs: 5 },
      });

      const result = await taskDecompositionService.executeNextSubtask(task.id, executor);
      expect(result).toBeTruthy();
      expect(result?.subtask.retryCount).toBe(1);
    });

    it("handles executor throwing an error", async () => {
      const task = await taskDecompositionService.decomposePrompt("proj1", "Build a component");
      await taskDecompositionService.startTask(task.id);

      const executor = vi.fn().mockRejectedValue(new Error("executor crashed"));

      const result = await taskDecompositionService.executeNextSubtask(task.id, executor);
      expect(result).toBeTruthy();
      expect(result?.result.success).toBe(false);
      expect(result?.result.errors.length).toBeGreaterThan(0);
    });
  });

  describe("getTask", () => {
    it("returns undefined for non-existent task", () => {
      expect(taskDecompositionService.getTask("nonexistent")).toBeUndefined();
    });
  });

  describe("getTaskProgress", () => {
    it("returns null for non-existent task", () => {
      expect(taskDecompositionService.getTaskProgress("nonexistent")).toBeNull();
    });

    it("returns progress for existing task", async () => {
      const task = await taskDecompositionService.decomposePrompt("proj1", "Build app");
      const progress = taskDecompositionService.getTaskProgress(task.id);
      expect(progress).toBeTruthy();
      expect(progress?.total).toBeGreaterThan(0);
      expect(progress?.completed).toBe(0);
    });
  });

  describe("pauseTask", () => {
    it("pauses a running task", async () => {
      const task = await taskDecompositionService.decomposePrompt("proj1", "Build app");
      await taskDecompositionService.startTask(task.id);
      taskDecompositionService.pauseTask(task.id);
      const updated = taskDecompositionService.getTask(task.id);
      expect(updated?.status).toBe("paused");
    });

    it("does not change status if not running", async () => {
      const task = await taskDecompositionService.decomposePrompt("proj1", "Build app");
      taskDecompositionService.pauseTask(task.id);
      const updated = taskDecompositionService.getTask(task.id);
      expect(updated?.status).toBe("pending");
    });
  });

  describe("resumeTask", () => {
    it("resumes a paused task", async () => {
      const task = await taskDecompositionService.decomposePrompt("proj1", "Build app");
      await taskDecompositionService.startTask(task.id);
      taskDecompositionService.pauseTask(task.id);
      taskDecompositionService.resumeTask(task.id);
      const updated = taskDecompositionService.getTask(task.id);
      expect(updated?.status).toBe("running");
    });
  });

  describe("cancelTask", () => {
    it("cancels a task and skips pending subtasks", async () => {
      const task = await taskDecompositionService.decomposePrompt("proj1", "Build app");
      taskDecompositionService.cancelTask(task.id);
      const updated = taskDecompositionService.getTask(task.id);
      expect(updated?.status).toBe("failed");
      const skippedSubtasks = updated?.subtasks.filter((s) => s.status === "skipped");
      expect(skippedSubtasks?.length).toBeGreaterThan(0);
    });
  });

  describe("destroy", () => {
    it("does not throw", () => {
      expect(() => taskDecompositionService.destroy()).not.toThrow();
    });
  });
});
