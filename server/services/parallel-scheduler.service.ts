import { EventEmitter } from "events";
import { BaseService, ManagedMap } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";
import { getErrorMessage } from "../lib/errors";
import { taskDecompositionService, type Subtask, type SubtaskResult, type DecomposedTask } from "./task-decomposition.service";
import { changeScopeAnalyzerService } from "./change-scope-analyzer.service";

export interface SchedulerConfig {
  maxConcurrency: number;
  llmConcurrencyLimit: number;
  retryFailedTasks: boolean;
  failFast: boolean;
  taskTimeoutMs: number;
}

export type SchedulerEventType =
  | "task_started"
  | "task_completed"
  | "task_failed"
  | "task_retrying"
  | "execution_started"
  | "execution_completed"
  | "execution_failed";

export interface SchedulerEvent {
  type: SchedulerEventType;
  taskId: string;
  subtaskId?: string;
  subtaskTitle?: string;
  parallelGroup?: number;
  progress?: {
    total: number;
    completed: number;
    failed: number;
    inProgress: number;
    activeSubtasks: string[];
  };
  error?: string;
  timestamp: number;
}

export interface ParallelExecutionResult {
  taskId: string;
  success: boolean;
  totalSubtasks: number;
  completedSubtasks: number;
  failedSubtasks: number;
  wallClockMs: number;
  totalCpuMs: number;
  speedup: number;
  groupsExecuted: number;
}

type SubtaskExecutor = (subtask: Subtask) => Promise<SubtaskResult>;

interface ActiveExecution {
  taskId: string;
  startedAt: number;
  activeSubtasks: Map<string, { subtask: Subtask; startedAt: number }>;
  completedCount: number;
  failedCount: number;
  totalCpuMs: number;
  aborted: boolean;
}

const DEFAULT_CONFIG: SchedulerConfig = {
  maxConcurrency: 3,
  llmConcurrencyLimit: 5,
  retryFailedTasks: true,
  failFast: false,
  taskTimeoutMs: 300000,
};

class ParallelSchedulerService extends BaseService {
  private static instance: ParallelSchedulerService;
  private config: SchedulerConfig = { ...DEFAULT_CONFIG };
  private executions: ManagedMap<string, ActiveExecution>;
  private emitter = new EventEmitter();
  private activeLLMRequests = 0;

  private constructor() {
    super("ParallelScheduler");
    this.executions = this.createManagedMap<string, ActiveExecution>({ maxSize: 50, strategy: "lru" });
    this.emitter.setMaxListeners(100);
  }

  static getInstance(): ParallelSchedulerService {
    if (!ParallelSchedulerService.instance) {
      ParallelSchedulerService.instance = new ParallelSchedulerService();
    }
    return ParallelSchedulerService.instance;
  }

  configure(config: Partial<SchedulerConfig>): void {
    const merged = { ...this.config, ...config };
    if (merged.maxConcurrency < 1) merged.maxConcurrency = 1;
    if (merged.maxConcurrency > 20) merged.maxConcurrency = 20;
    if (merged.llmConcurrencyLimit < 1) merged.llmConcurrencyLimit = 1;
    if (merged.llmConcurrencyLimit > 50) merged.llmConcurrencyLimit = 50;
    if (merged.taskTimeoutMs < 5000) merged.taskTimeoutMs = 5000;
    if (merged.taskTimeoutMs > 600000) merged.taskTimeoutMs = 600000;
    this.config = merged;
    this.log("Scheduler configured", { config: this.config });
  }

  getConfig(): SchedulerConfig {
    return { ...this.config };
  }

  onEvent(listener: (event: SchedulerEvent) => void): () => void {
    this.emitter.on("scheduler:event", listener);
    return () => {
      this.emitter.off("scheduler:event", listener);
    };
  }

  private emit(event: SchedulerEvent): void {
    this.emitter.emit("scheduler:event", event);
  }

  async executeParallel(
    taskId: string,
    executor: SubtaskExecutor,
    onProgress?: (event: SchedulerEvent) => void
  ): Promise<ParallelExecutionResult> {
    const task = taskDecompositionService.getTask(taskId);
    if (!task) {
      throw new Error(`Task ${taskId} not found`);
    }

    const removeListener = onProgress ? this.onEvent((event) => {
      if (event.taskId === taskId) onProgress(event);
    }) : undefined;

    const execution: ActiveExecution = {
      taskId,
      startedAt: Date.now(),
      activeSubtasks: new Map(),
      completedCount: 0,
      failedCount: 0,
      totalCpuMs: 0,
      aborted: false,
    };
    this.executions.set(taskId, execution);

    await taskDecompositionService.startTask(taskId);

    const conflicts = this.detectFileConflicts(task.subtasks);
    if (conflicts.length > 0) {
      for (const conflict of conflicts) {
        const existingEdges = task.dag.edges.map(e => `${e.from}->${e.to}`);
        const edgeKey = `${conflict.subtaskA}->${conflict.subtaskB}`;
        if (!existingEdges.includes(edgeKey)) {
          task.dag.edges.push({
            from: conflict.subtaskA,
            to: conflict.subtaskB,
            type: "conflict",
          });
          this.log("Added conflict edge to DAG", {
            from: conflict.subtaskA,
            to: conflict.subtaskB,
            files: conflict.conflictingFiles.join(", "),
          });
        }
      }
      taskDecompositionService.rebuildDAGGroups(taskId);
    }

    this.emit({
      type: "execution_started",
      taskId,
      progress: this.getProgressSnapshot(task, execution),
      timestamp: Date.now(),
    });

    this.log("Starting parallel execution", {
      taskId,
      totalSubtasks: task.subtasks.length,
      maxConcurrency: this.config.maxConcurrency,
      parallelGroups: task.dag.parallelGroups.length,
      maxParallelism: task.dag.maxParallelism,
      fileConflicts: conflicts.length,
    });

    let executionError: string | undefined;
    try {
      await this.runDAGExecution(task, executor, execution);
    } catch (error) {
      executionError = getErrorMessage(error);
    } finally {
      if (removeListener) removeListener();
    }

    const wallClockMs = Date.now() - execution.startedAt;
    const speedup = wallClockMs > 0 && execution.totalCpuMs > 0
      ? execution.totalCpuMs / wallClockMs
      : 1;

    const success = !executionError && execution.failedCount === 0;

    const result: ParallelExecutionResult = {
      taskId,
      success,
      totalSubtasks: task.subtasks.length,
      completedSubtasks: execution.completedCount,
      failedSubtasks: execution.failedCount,
      wallClockMs,
      totalCpuMs: execution.totalCpuMs,
      speedup: Math.round(speedup * 10) / 10,
      groupsExecuted: task.dag.parallelGroups.length,
    };

    this.emit({
      type: success ? "execution_completed" : "execution_failed",
      taskId,
      error: executionError,
      progress: this.getProgressSnapshot(task, execution),
      timestamp: Date.now(),
    });

    this.log("Parallel execution completed", {
      taskId: result.taskId,
      success: result.success,
      totalSubtasks: result.totalSubtasks,
      completedSubtasks: result.completedSubtasks,
      failedSubtasks: result.failedSubtasks,
      speedup: result.speedup,
      wallClockMs: result.wallClockMs,
    });
    this.executions.delete(taskId);

    return result;
  }

  private async runDAGExecution(
    task: DecomposedTask,
    executor: SubtaskExecutor,
    execution: ActiveExecution
  ): Promise<void> {
    const completionSignal = () => {
      return new Promise<void>(resolve => {
        const check = () => {
          if (execution.aborted) { resolve(); return; }
          const ready = taskDecompositionService.findAllExecutableSubtasks(task.id);
          const hasSlots = execution.activeSubtasks.size < this.config.maxConcurrency;
          if ((ready.length > 0 && hasSlots) || execution.activeSubtasks.size === 0) {
            resolve();
          } else {
            setTimeout(check, 50);
          }
        };
        check();
      });
    };

    const dispatchReady = () => {
      if (execution.aborted) return;
      const ready = taskDecompositionService.findAllExecutableSubtasks(task.id);
      const availableSlots = this.config.maxConcurrency - execution.activeSubtasks.size;
      const toDispatch = ready.slice(0, Math.max(0, availableSlots));

      for (const subtask of toDispatch) {
        this.executeSubtask(task.id, subtask, executor, execution)
          .then(() => {
            if (this.config.failFast && execution.failedCount > 0) {
              execution.aborted = true;
            }
            dispatchReady();
          });
      }
    };

    dispatchReady();

    while (!execution.aborted) {
      await completionSignal();

      if (execution.aborted) break;

      const ready = taskDecompositionService.findAllExecutableSubtasks(task.id);
      if (ready.length === 0 && execution.activeSubtasks.size === 0) {
        break;
      }

      if (this.config.failFast && execution.failedCount > 0) {
        execution.aborted = true;
        break;
      }

      dispatchReady();
    }

    const maxWait = this.config.taskTimeoutMs;
    const start = Date.now();
    while (execution.activeSubtasks.size > 0 && Date.now() - start < maxWait) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  private async executeSubtask(
    taskId: string,
    subtask: Subtask,
    executor: SubtaskExecutor,
    execution: ActiveExecution
  ): Promise<void> {
    taskDecompositionService.markSubtaskInProgress(taskId, subtask.id);
    execution.activeSubtasks.set(subtask.id, { subtask, startedAt: Date.now() });

    this.emit({
      type: "task_started",
      taskId,
      subtaskId: subtask.id,
      subtaskTitle: subtask.title,
      progress: this.getProgressSnapshot(
        taskDecompositionService.getTask(taskId)!,
        execution
      ),
      timestamp: Date.now(),
    });

    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
    try {
      await this.acquireLLMSlot();

      const timeoutPromise = new Promise<SubtaskResult>((_, reject) => {
        timeoutHandle = setTimeout(
          () => reject(new Error(`Subtask "${subtask.title}" timed out after ${this.config.taskTimeoutMs}ms`)),
          this.config.taskTimeoutMs
        );
      });

      const executorPromise = executor(subtask).then(result => {
        if (timeoutHandle) clearTimeout(timeoutHandle);
        return result;
      });

      const result = await Promise.race([executorPromise, timeoutPromise]);

      this.releaseLLMSlot();

      const elapsed = Date.now() - (execution.activeSubtasks.get(subtask.id)?.startedAt || Date.now());
      execution.totalCpuMs += elapsed;

      if (result.success) {
        taskDecompositionService.markSubtaskCompleted(taskId, subtask.id, result);
        execution.completedCount++;

        this.emit({
          type: "task_completed",
          taskId,
          subtaskId: subtask.id,
          subtaskTitle: subtask.title,
          progress: this.getProgressSnapshot(
            taskDecompositionService.getTask(taskId)!,
            execution
          ),
          timestamp: Date.now(),
        });
      } else {
        const errorMsg = result.errors?.join("; ") || "Unknown error";
        this.handleSubtaskFailure(taskId, subtask, errorMsg, execution);
      }
    } catch (error) {
      if (timeoutHandle) clearTimeout(timeoutHandle);
      this.releaseLLMSlot();
      const errorMsg = getErrorMessage(error);
      this.handleSubtaskFailure(taskId, subtask, errorMsg, execution);
    } finally {
      execution.activeSubtasks.delete(subtask.id);
    }
  }

  private handleSubtaskFailure(
    taskId: string,
    subtask: Subtask,
    errorMsg: string,
    execution: ActiveExecution
  ): void {
    const currentSubtask = taskDecompositionService.getTask(taskId)?.subtasks.find(s => s.id === subtask.id);
    const retriesLeft = currentSubtask
      ? currentSubtask.maxRetries - currentSubtask.retryCount - 1
      : 0;
    const canRetry = this.config.retryFailedTasks && retriesLeft > 0;

    taskDecompositionService.markSubtaskFailed(taskId, subtask.id, errorMsg);

    if (canRetry) {
      this.emit({
        type: "task_retrying",
        taskId,
        subtaskId: subtask.id,
        subtaskTitle: subtask.title,
        error: errorMsg,
        timestamp: Date.now(),
      });
    } else {
      execution.failedCount++;
      this.emit({
        type: "task_failed",
        taskId,
        subtaskId: subtask.id,
        subtaskTitle: subtask.title,
        error: errorMsg,
        progress: this.getProgressSnapshot(
          taskDecompositionService.getTask(taskId)!,
          execution
        ),
        timestamp: Date.now(),
      });

      this.skipBlockedDependents(taskId, subtask.id, execution);
    }
  }

  private skipBlockedDependents(
    taskId: string,
    failedSubtaskId: string,
    execution: ActiveExecution
  ): void {
    const task = taskDecompositionService.getTask(taskId);
    if (!task) return;

    const dependentIds = task.dag.edges
      .filter(e => e.from === failedSubtaskId)
      .map(e => e.to);

    for (const depId of dependentIds) {
      const dep = task.subtasks.find(s => s.id === depId);
      if (dep && dep.status === "pending") {
        taskDecompositionService.markSubtaskFailed(
          taskId,
          depId,
          `Skipped: dependency "${failedSubtaskId}" failed`
        );
        execution.failedCount++;

        this.emit({
          type: "task_failed",
          taskId,
          subtaskId: depId,
          subtaskTitle: dep.title,
          error: `Skipped: dependency failed`,
          progress: this.getProgressSnapshot(task, execution),
          timestamp: Date.now(),
        });

        this.skipBlockedDependents(taskId, depId, execution);
      }
    }
  }

  private async acquireLLMSlot(): Promise<void> {
    while (this.activeLLMRequests >= this.config.llmConcurrencyLimit) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    this.activeLLMRequests++;
  }

  private releaseLLMSlot(): void {
    this.activeLLMRequests = Math.max(0, this.activeLLMRequests - 1);
  }

  private getProgressSnapshot(
    task: DecomposedTask,
    execution: ActiveExecution
  ): SchedulerEvent["progress"] {
    return {
      total: task.progress.total,
      completed: task.progress.completed,
      failed: task.progress.failed,
      inProgress: execution.activeSubtasks.size,
      activeSubtasks: Array.from(execution.activeSubtasks.keys()),
    };
  }

  getExecutionState(taskId: string): {
    active: boolean;
    activeSubtasks: Array<{ id: string; title: string; runningMs: number }>;
    completedCount: number;
    failedCount: number;
    wallClockMs: number;
  } | null {
    const execution = this.executions.get(taskId);
    if (!execution) return null;

    return {
      active: true,
      activeSubtasks: Array.from(execution.activeSubtasks.entries()).map(([id, entry]) => ({
        id,
        title: entry.subtask.title,
        runningMs: Date.now() - entry.startedAt,
      })),
      completedCount: execution.completedCount,
      failedCount: execution.failedCount,
      wallClockMs: Date.now() - execution.startedAt,
    };
  }

  cancelExecution(taskId: string): boolean {
    const execution = this.executions.get(taskId);
    if (!execution) return false;
    execution.aborted = true;
    taskDecompositionService.cancelTask(taskId);
    this.log("Execution cancelled", { taskId });
    return true;
  }

  detectFileConflicts(
    subtasks: Subtask[]
  ): Array<{ subtaskA: string; subtaskB: string; conflictingFiles: string[] }> {
    const conflicts: Array<{ subtaskA: string; subtaskB: string; conflictingFiles: string[] }> = [];

    for (let i = 0; i < subtasks.length; i++) {
      for (let j = i + 1; j < subtasks.length; j++) {
        const a = subtasks[i];
        const b = subtasks[j];

        const scopeA = changeScopeAnalyzerService.analyzeScope(a.description, "");
        const scopeB = changeScopeAnalyzerService.analyzeScope(b.description, "");

        const filesA = new Set(scopeA.affectedFiles.map(f => f.path));
        const filesB = new Set(scopeB.affectedFiles.map(f => f.path));

        const overlapping = [...filesA].filter(f => filesB.has(f));

        if (overlapping.length > 0) {
          conflicts.push({
            subtaskA: a.id,
            subtaskB: b.id,
            conflictingFiles: overlapping,
          });
          this.log("File conflict detected between subtasks", {
            subtaskA: a.id,
            subtaskB: b.id,
            files: overlapping.join(", "),
          });
        }
      }
    }
    return conflicts;
  }

  destroy(): void {
    for (const execution of this.executions.values()) {
      execution.aborted = true;
    }
    this.executions.clear();
    this.emitter.removeAllListeners();
    this.log("ParallelScheduler destroyed");
  }
}

export const parallelSchedulerService = lazyService(() => ParallelSchedulerService.getInstance());
