import { BaseService } from "../lib/base-service";

interface V2Config {
  speculativeDecoding: boolean;
  kvCaching: boolean;
  hardwareOptimization: boolean;
  streamingBudget: boolean;
  conversationCompression: boolean;
}

interface GenerationContext {
  prompt: string;
  taskType: "build" | "plan" | "discuss" | "design";
  modelName: string;
  projectId: string;
}

interface GenerationResult {
  optimizedContext: string;
  selectedModel: string;
  metrics: {
    contextTokens: number;
    optimizationTimeMs: number;
  };
}

class V2OrchestratorService extends BaseService {
  private static instance: V2OrchestratorService;
  private config: V2Config = {
    speculativeDecoding: true,
    kvCaching: true,
    hardwareOptimization: true,
    streamingBudget: true,
    conversationCompression: true,
  };
  private initialized = false;

  private constructor() {
    super("V2OrchestratorService");
  }

  static getInstance(): V2OrchestratorService {
    if (!V2OrchestratorService.instance) {
      V2OrchestratorService.instance = new V2OrchestratorService();
    }
    return V2OrchestratorService.instance;
  }

  destroy(): void {
    this.initialized = false;
  }

  configure(partial: Partial<V2Config>): void {
    this.config = { ...this.config, ...partial };
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    this.log("V2 Orchestrator initialized");
  }

  async prepareGeneration(context: GenerationContext): Promise<GenerationResult> {
    const start = Date.now();

    let optimizedContext = context.prompt;

    if (this.config.hardwareOptimization) {
      try {
        const { hardwareOptimizerService } = await import("./hardware-optimizer.service");
        hardwareOptimizerService.getHardwareProfile();
      } catch (err) {
        console.warn("[v2-orchestrator] Hardware profile lookup failed (non-blocking)", err);
      }
    }

    const contextTokens = Math.ceil(optimizedContext.length / 4);

    return {
      optimizedContext,
      selectedModel: context.modelName || "default-model",
      metrics: {
        contextTokens,
        optimizationTimeMs: Date.now() - start,
      },
    };
  }
}

export const v2OrchestratorService = V2OrchestratorService.getInstance();
