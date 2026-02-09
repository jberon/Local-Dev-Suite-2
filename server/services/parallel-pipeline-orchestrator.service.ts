import { EventEmitter } from "events";
import { BaseService, ManagedMap } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";
import { modelPoolManager, type SlotCheckout } from "./model-pool-manager.service";

export interface PipelineStep {
  name: string;
  role: "planner" | "builder" | "reviewer" | "any";
  dependencies: string[];
  execute: (checkout: SlotCheckout) => Promise<PipelineStepResult>;
  timeoutMs?: number;
}

export interface PipelineStepResult {
  success: boolean;
  output?: unknown;
  error?: string;
  tokensUsed?: number;
}

export interface PipelineDefinition {
  id: string;
  name: string;
  steps: PipelineStep[];
}

export type StepStatus = "pending" | "running" | "completed" | "failed" | "skipped";

export interface StepState {
  name: string;
  status: StepStatus;
  startedAt: number | null;
  completedAt: number | null;
  result: PipelineStepResult | null;
  slotId: string | null;
  model: string | null;
}

export interface PipelineState {
  id: string;
  name: string;
  status: "pending" | "running" | "completed" | "failed";
  steps: Map<string, StepState>;
  startedAt: number | null;
  completedAt: number | null;
  progress: number;
}

export interface PipelineProgress {
  pipelineId: string;
  pipelineName: string;
  stepName: string;
  stepStatus: StepStatus;
  overallProgress: number;
  completedSteps: number;
  totalSteps: number;
}

const DEFAULT_STEP_TIMEOUT_MS = 300000;

class ParallelPipelineOrchestratorService extends BaseService {
  private static instance: ParallelPipelineOrchestratorService;
  private pipelines!: ManagedMap<string, PipelineState>;
  private definitions!: ManagedMap<string, PipelineDefinition>;
  private emitter = new EventEmitter();

  private constructor() {
    super("ParallelPipelineOrchestrator");
    this.pipelines = this.createManagedMap<string, PipelineState>({ maxSize: 100, strategy: "fifo" });
    this.definitions = this.createManagedMap<string, PipelineDefinition>({ maxSize: 100, strategy: "lru" });
    this.emitter.setMaxListeners(50);
  }

  static getInstance(): ParallelPipelineOrchestratorService {
    if (!ParallelPipelineOrchestratorService.instance) {
      ParallelPipelineOrchestratorService.instance = new ParallelPipelineOrchestratorService();
    }
    return ParallelPipelineOrchestratorService.instance;
  }

  destroy(): void {
    this.pipelines.clear();
    this.definitions.clear();
    this.emitter.removeAllListeners();
    this.log("ParallelPipelineOrchestrator destroyed");
  }

  on(event: string, listener: (...args: unknown[]) => void): void {
    this.emitter.on(event, listener);
  }

  off(event: string, listener: (...args: unknown[]) => void): void {
    this.emitter.off(event, listener);
  }

  async executePipeline(definition: PipelineDefinition): Promise<PipelineState> {
    this.validatePipeline(definition);
    this.definitions.set(definition.id, definition);

    const state: PipelineState = {
      id: definition.id,
      name: definition.name,
      status: "running",
      steps: new Map(),
      startedAt: Date.now(),
      completedAt: null,
      progress: 0,
    };

    for (const step of definition.steps) {
      state.steps.set(step.name, {
        name: step.name,
        status: "pending",
        startedAt: null,
        completedAt: null,
        result: null,
        slotId: null,
        model: null,
      });
    }

    this.pipelines.set(definition.id, state);

    this.log("Pipeline execution started", {
      pipelineId: definition.id,
      pipelineName: definition.name,
      totalSteps: definition.steps.length,
    });

    this.emitProgress(state, "pipeline_started");

    try {
      await this.runPipelineLoop(definition, state);
    } catch (error) {
      state.status = "failed";
      state.completedAt = Date.now();
      this.logError("Pipeline execution failed", {
        pipelineId: definition.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    this.emitProgress(state, "pipeline_completed");
    return state;
  }

  private async runPipelineLoop(definition: PipelineDefinition, state: PipelineState): Promise<void> {
    const stepMap = new Map<string, PipelineStep>();
    for (const step of definition.steps) {
      stepMap.set(step.name, step);
    }

    while (true) {
      const readySteps = this.getReadySteps(definition, state);
      const pendingOrRunning = Array.from(state.steps.values()).filter(
        s => s.status === "pending" || s.status === "running"
      );

      if (pendingOrRunning.length === 0) break;
      if (readySteps.length === 0 && !Array.from(state.steps.values()).some(s => s.status === "running")) {
        const hasFailed = Array.from(state.steps.values()).some(s => s.status === "failed");
        if (hasFailed) {
          this.skipDependentSteps(definition, state);
        }
        break;
      }

      if (readySteps.length === 0) {
        await new Promise(resolve => setTimeout(resolve, 100));
        continue;
      }

      const execPromises: Promise<void>[] = [];
      for (const stepName of readySteps) {
        const step = stepMap.get(stepName);
        if (!step) continue;
        execPromises.push(this.executeStep(step, state));
      }

      await Promise.all(execPromises);
      this.updateProgress(state);
    }

    const allSteps = Array.from(state.steps.values());
    const allSucceeded = allSteps.every(s => s.status === "completed");
    state.status = allSucceeded ? "completed" : "failed";
    state.completedAt = Date.now();
    state.progress = 100;

    this.log("Pipeline execution finished", {
      pipelineId: state.id,
      status: state.status,
      durationMs: state.completedAt - (state.startedAt || state.completedAt),
      completedSteps: allSteps.filter(s => s.status === "completed").length,
      failedSteps: allSteps.filter(s => s.status === "failed").length,
      skippedSteps: allSteps.filter(s => s.status === "skipped").length,
    });
  }

  private async executeStep(step: PipelineStep, state: PipelineState): Promise<void> {
    const stepState = state.steps.get(step.name);
    if (!stepState) return;

    const checkout = await modelPoolManager.checkout(step.role, undefined, 60000);
    if (!checkout) {
      stepState.status = "failed";
      stepState.completedAt = Date.now();
      stepState.result = { success: false, error: "No model slot available" };
      this.logWarn("No slot available for step", { stepName: step.name, pipelineId: state.id });
      this.emitProgress(state, "step_failed", step.name);
      return;
    }

    stepState.status = "running";
    stepState.startedAt = Date.now();
    stepState.slotId = checkout.slotId;
    stepState.model = checkout.model;

    this.log("Step execution started", {
      pipelineId: state.id,
      stepName: step.name,
      model: checkout.model,
      slotId: checkout.slotId,
    });

    this.emitProgress(state, "step_started", step.name);

    const timeoutMs = step.timeoutMs || DEFAULT_STEP_TIMEOUT_MS;

    try {
      const result = await Promise.race([
        step.execute(checkout),
        new Promise<PipelineStepResult>((_, reject) =>
          setTimeout(() => reject(new Error(`Step "${step.name}" timed out after ${timeoutMs}ms`)), timeoutMs)
        ),
      ]);

      stepState.status = result.success ? "completed" : "failed";
      stepState.completedAt = Date.now();
      stepState.result = result;

      const tokensUsed = result.tokensUsed || 0;
      modelPoolManager.releaseSlot(checkout.slotId, tokensUsed, `pipeline:${state.name}:${step.name}`);

      this.log("Step execution finished", {
        pipelineId: state.id,
        stepName: step.name,
        success: result.success,
        durationMs: stepState.completedAt - (stepState.startedAt || stepState.completedAt),
        tokensUsed,
      });

      this.emitProgress(state, result.success ? "step_completed" : "step_failed", step.name);
    } catch (error) {
      stepState.status = "failed";
      stepState.completedAt = Date.now();
      stepState.result = {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };

      modelPoolManager.releaseSlot(checkout.slotId, 0, `pipeline:${state.name}:${step.name}:failed`);

      this.logError("Step execution error", {
        pipelineId: state.id,
        stepName: step.name,
        error: error instanceof Error ? error.message : String(error),
      });

      this.emitProgress(state, "step_failed", step.name);
    }
  }

  private getReadySteps(definition: PipelineDefinition, state: PipelineState): string[] {
    const ready: string[] = [];

    for (const step of definition.steps) {
      const stepState = state.steps.get(step.name);
      if (!stepState || stepState.status !== "pending") continue;

      const depsCompleted = step.dependencies.every(dep => {
        const depState = state.steps.get(dep);
        return depState && depState.status === "completed";
      });

      const depsFailed = step.dependencies.some(dep => {
        const depState = state.steps.get(dep);
        return depState && (depState.status === "failed" || depState.status === "skipped");
      });

      if (depsFailed) continue;
      if (depsCompleted) ready.push(step.name);
    }

    return ready;
  }

  private skipDependentSteps(definition: PipelineDefinition, state: PipelineState): void {
    let changed = true;
    while (changed) {
      changed = false;
      for (const step of definition.steps) {
        const stepState = state.steps.get(step.name);
        if (!stepState || stepState.status !== "pending") continue;

        const depsFailed = step.dependencies.some(dep => {
          const depState = state.steps.get(dep);
          return depState && (depState.status === "failed" || depState.status === "skipped");
        });

        if (depsFailed) {
          stepState.status = "skipped";
          stepState.completedAt = Date.now();
          stepState.result = { success: false, error: "Skipped due to failed dependency" };
          changed = true;

          this.log("Step skipped due to failed dependency", {
            pipelineId: state.id,
            stepName: step.name,
          });

          this.emitProgress(state, "step_skipped", step.name);
        }
      }
    }
  }

  private updateProgress(state: PipelineState): void {
    const allSteps = Array.from(state.steps.values());
    const completed = allSteps.filter(s => s.status === "completed" || s.status === "failed" || s.status === "skipped").length;
    state.progress = Math.round((completed / allSteps.length) * 100);
  }

  private emitProgress(state: PipelineState, event: string, stepName?: string): void {
    const allSteps = Array.from(state.steps.values());
    const completedCount = allSteps.filter(s => s.status === "completed").length;

    const progress: PipelineProgress = {
      pipelineId: state.id,
      pipelineName: state.name,
      stepName: stepName || "",
      stepStatus: stepName ? (state.steps.get(stepName)?.status || "pending") : "pending",
      overallProgress: state.progress,
      completedSteps: completedCount,
      totalSteps: allSteps.length,
    };

    this.emitter.emit("pipeline:progress", progress);
    this.emitter.emit(`pipeline:${event}`, progress);
  }

  private validatePipeline(definition: PipelineDefinition): void {
    const stepNames = new Set(definition.steps.map(s => s.name));

    for (const step of definition.steps) {
      for (const dep of step.dependencies) {
        if (!stepNames.has(dep)) {
          throw new Error(`Step "${step.name}" depends on unknown step "${dep}"`);
        }
      }
    }

    if (this.hasCyclicDependencies(definition)) {
      throw new Error(`Pipeline "${definition.name}" has cyclic dependencies`);
    }
  }

  private hasCyclicDependencies(definition: PipelineDefinition): boolean {
    const visited = new Set<string>();
    const inStack = new Set<string>();

    const stepMap = new Map<string, PipelineStep>();
    for (const step of definition.steps) {
      stepMap.set(step.name, step);
    }

    const dfs = (name: string): boolean => {
      if (inStack.has(name)) return true;
      if (visited.has(name)) return false;

      visited.add(name);
      inStack.add(name);

      const step = stepMap.get(name);
      if (step) {
        for (const dep of step.dependencies) {
          if (dfs(dep)) return true;
        }
      }

      inStack.delete(name);
      return false;
    };

    for (const step of definition.steps) {
      if (dfs(step.name)) return true;
    }

    return false;
  }

  getPipelineState(pipelineId: string): PipelineState | undefined {
    return this.pipelines.get(pipelineId);
  }

  getAllPipelines(): PipelineState[] {
    return Array.from(this.pipelines.values());
  }

  getActivePipelines(): PipelineState[] {
    return Array.from(this.pipelines.values()).filter(p => p.status === "running");
  }

  cancelPipeline(pipelineId: string): boolean {
    const state = this.pipelines.get(pipelineId);
    if (!state || state.status !== "running") return false;

    for (const [, stepState] of Array.from(state.steps.entries())) {
      if (stepState.status === "pending") {
        stepState.status = "skipped";
        stepState.completedAt = Date.now();
        stepState.result = { success: false, error: "Pipeline cancelled" };
      }
    }

    state.status = "failed";
    state.completedAt = Date.now();

    this.log("Pipeline cancelled", { pipelineId });
    this.emitProgress(state, "pipeline_cancelled");
    return true;
  }
}

export const parallelPipelineOrchestrator = lazyService(() => ParallelPipelineOrchestratorService.getInstance());
