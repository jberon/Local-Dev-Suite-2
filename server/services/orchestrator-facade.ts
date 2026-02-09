import { AIOrchestrator, type OrchestratorEvent, type LLMSettings } from "./orchestrator";
import { ProductionOrchestrator, type ProductionEvent, type ProjectFile } from "./productionOrchestrator";
import { v2OrchestratorService, type V2GenerationContext, type V2GenerationResult } from "./v2-orchestrator.service";
import { logger } from "../lib/logger";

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
 * Routing logic:
 * - **productionMode + dualModels** → {@link ProductionOrchestrator}
 *   Multi-file, quality-gated output with planning/building/testing/review phases.
 * - **dualModels** (without productionMode) → {@link AIOrchestrator} boosted by
 *   the {@link v2OrchestratorService} "dream team" pipeline (speculative decoding,
 *   pattern library, closed-loop autofix, etc.).
 * - **default** → {@link AIOrchestrator} in standard single-model mode.
 */
export class OrchestratorFacade {
  /**
   * Route a generation request to the appropriate orchestrator.
   *
   * @param projectId - The project to generate for.
   * @param prompt    - The user's natural-language request.
   * @param options   - LLM settings and optional callbacks.
   * @returns A discriminated union describing the generation result.
   */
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

  /**
   * Determine which orchestrator pipeline to use based on settings.
   *
   * @returns `"production"` | `"v2-enhanced"` | `"standard"`
   */
  private resolveRoute(settings: LLMSettings): "production" | "v2-enhanced" | "standard" {
    if (settings.productionMode && settings.useDualModels) return "production";
    if (settings.useDualModels) return "v2-enhanced";
    return "standard";
  }
}

export const orchestratorFacade = new OrchestratorFacade();
