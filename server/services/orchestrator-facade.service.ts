import { AIOrchestrator, type OrchestratorEvent, type LLMSettings } from "./orchestrator.service";
import { ProductionOrchestrator, type ProductionEvent, type ProjectFile } from "./production-orchestrator.service";
import { v2OrchestratorService, type V2GenerationContext, type V2GenerationResult } from "./v2-orchestrator.service";
import { parallelPipelineOrchestrator, type PipelineDefinition, type PipelineState, type PipelineProgress } from "./parallel-pipeline-orchestrator.service";
import { logger } from "../lib/logger";
import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";

export interface GenerationOptions {
  settings: LLMSettings;
  existingCode?: string;
  onOrchestratorEvent?: (event: OrchestratorEvent) => void;
  onProductionEvent?: (event: ProductionEvent) => void;
}

export type GenerationResult =
  | { mode: "standard"; success: boolean; code: string; summary: string }
  | { mode: "production"; success: boolean; files: ProjectFile[]; summary: string; qualityScore: number }
  | { mode: "v2-enhanced"; success: boolean; code: string; summary: string; v2Result: V2GenerationResult };

/**
 * OrchestratorFacade — single entry point for all generation orchestration.
 *
 * Routing logic (via {@link generate}):
 * - **productionMode + dualModels** → {@link ProductionOrchestrator}
 * - **dualModels** (without productionMode) → {@link AIOrchestrator} + v2 pipeline
 * - **default** → {@link AIOrchestrator} in standard single-model mode
 *
 * Parallel pipeline (via {@link runParallel}):
 * - Delegates to {@link parallelPipelineOrchestrator} for DAG-based step execution.
 */
export class OrchestratorFacade extends BaseService {
  private static instance: OrchestratorFacade;
  static getInstance(): OrchestratorFacade {
    if (!OrchestratorFacade.instance) {
      OrchestratorFacade.instance = new OrchestratorFacade();
    }
    return OrchestratorFacade.instance;
  }

  constructor() { super("OrchestratorFacade"); }

  destroy(): void {}

  async generate(projectId: string, prompt: string, options: GenerationOptions): Promise<GenerationResult> {
    const { settings } = options;
    const route = this.resolveRoute(settings);
    logger.info("[OrchestratorFacade] Routing generation", { projectId, route });

    switch (route) {
      case "production": {
        const noop = () => {};
        const orchestrator = new ProductionOrchestrator(settings, options.onProductionEvent ?? noop);
        const result = await orchestrator.run(prompt);
        return { mode: "production", ...result };
      }

      case "v2-enhanced": {
        await v2OrchestratorService.initialize();
        const v2Context: V2GenerationContext = {
          prompt,
          projectId,
          taskType: "build",
          modelName: settings.model,
        };
        const v2Result = await v2OrchestratorService.prepareGeneration(v2Context);

        const noop = () => {};
        const orchestrator = new AIOrchestrator(settings, options.onOrchestratorEvent ?? noop, projectId);
        const result = await orchestrator.run(prompt, options.existingCode);
        return { mode: "v2-enhanced", ...result, v2Result };
      }

      default: {
        const noop = () => {};
        const orchestrator = new AIOrchestrator(settings, options.onOrchestratorEvent ?? noop, projectId);
        const result = await orchestrator.run(prompt, options.existingCode);
        return { mode: "standard", ...result };
      }
    }
  }

  async runParallel(definition: PipelineDefinition): Promise<PipelineState> {
    logger.info("[OrchestratorFacade] Running parallel pipeline", {
      pipelineId: definition.id,
      pipelineName: definition.name,
      steps: definition.steps.length,
    });
    return parallelPipelineOrchestrator.executePipeline(definition);
  }

  getParallelPipelineState(pipelineId: string): PipelineState | undefined {
    return parallelPipelineOrchestrator.getPipelineState(pipelineId);
  }

  getActiveParallelPipelines(): PipelineState[] {
    return parallelPipelineOrchestrator.getActivePipelines();
  }

  cancelParallelPipeline(pipelineId: string): boolean {
    logger.info("[OrchestratorFacade] Cancelling parallel pipeline", { pipelineId });
    return parallelPipelineOrchestrator.cancelPipeline(pipelineId);
  }

  onParallelProgress(listener: (progress: PipelineProgress) => void): void {
    parallelPipelineOrchestrator.on("progress", listener as (...args: unknown[]) => void);
  }

  offParallelProgress(listener: (progress: PipelineProgress) => void): void {
    parallelPipelineOrchestrator.off("progress", listener as (...args: unknown[]) => void);
  }

  private resolveRoute(settings: LLMSettings): "production" | "v2-enhanced" | "standard" {
    if (settings.productionMode && settings.useDualModels) return "production";
    if (settings.useDualModels) return "v2-enhanced";
    return "standard";
  }
}

export const orchestratorFacade = lazyService(() => OrchestratorFacade.getInstance());
