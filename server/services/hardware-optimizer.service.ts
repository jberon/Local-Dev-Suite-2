import { BaseService } from "../lib/base-service";
import os from "os";

interface HardwareProfile {
  platform: string;
  arch: string;
  cpuCores: number;
  totalMemoryGB: number;
  recommendedGPULayers: number;
  recommendedThreads: number;
  recommendedBatchSize: number;
  recommendedContextLength: number;
}

interface OptimizationConfig {
  gpuLayers: number;
  threads: number;
  batchSize: number;
  contextLength: number;
  flashAttention: boolean;
  mmap: boolean;
  tensorSplit: number[];
  lowVram: boolean;
  kvCacheType: string;
}

class HardwareOptimizerService extends BaseService {
  private static instance: HardwareOptimizerService;

  private constructor() {
    super("HardwareOptimizerService");
  }

  static getInstance(): HardwareOptimizerService {
    if (!HardwareOptimizerService.instance) {
      HardwareOptimizerService.instance = new HardwareOptimizerService();
    }
    return HardwareOptimizerService.instance;
  }

  destroy(): void {
    this.log("Shutting down HardwareOptimizerService");
  }

  getHardwareProfile(): HardwareProfile {
    const cpuCores = os.cpus().length;
    const totalMemoryGB = Math.round(os.totalmem() / (1024 * 1024 * 1024) * 10) / 10;
    return {
      platform: os.platform(),
      arch: os.arch(),
      cpuCores,
      totalMemoryGB,
      recommendedGPULayers: Math.min(35, Math.floor(totalMemoryGB * 2)),
      recommendedThreads: Math.max(1, Math.floor(cpuCores * 0.75)),
      recommendedBatchSize: 512,
      recommendedContextLength: totalMemoryGB >= 16 ? 8192 : 4096,
    };
  }

  getOptimizationConfig(modelSizeGB: number): OptimizationConfig {
    const profile = this.getHardwareProfile();
    const isHuge = modelSizeGB > profile.totalMemoryGB * 0.8;

    return {
      gpuLayers: isHuge ? 0 : Math.min(35, Math.floor(profile.totalMemoryGB * 2)),
      threads: profile.recommendedThreads,
      batchSize: isHuge ? 256 : 512,
      contextLength: isHuge ? 2048 : profile.recommendedContextLength,
      flashAttention: !isHuge,
      mmap: true,
      tensorSplit: [],
      lowVram: isHuge,
      kvCacheType: isHuge ? "q4_0" : "f16",
    };
  }

  getModelLoadConfig(modelPath: string, modelSizeGB: number): {
    modelPath: string;
    optimization: OptimizationConfig;
    estimatedVRAMMB: number;
    estimatedLoadTimeS: number;
  } {
    return {
      modelPath,
      optimization: this.getOptimizationConfig(modelSizeGB),
      estimatedVRAMMB: modelSizeGB * 1024,
      estimatedLoadTimeS: modelSizeGB * 2,
    };
  }

  canFitModel(modelSizeGB: number): boolean {
    const profile = this.getHardwareProfile();
    return modelSizeGB <= profile.totalMemoryGB * 0.9;
  }

  getMaxModelSize(): number {
    const profile = this.getHardwareProfile();
    return Math.floor(profile.totalMemoryGB * 0.85);
  }

  formatLMStudioConfig(): {
    n_gpu_layers: number;
    n_threads: number;
    n_batch: number;
    n_ctx: number;
  } {
    const profile = this.getHardwareProfile();
    return {
      n_gpu_layers: profile.recommendedGPULayers,
      n_threads: profile.recommendedThreads,
      n_batch: profile.recommendedBatchSize,
      n_ctx: profile.recommendedContextLength,
    };
  }

  getPerformanceEstimate(modelSizeGB: number, contextLength: number): {
    tokensPerSecond: number;
    firstTokenLatencyMs: number;
    memoryUsageGB: number;
  } {
    const profile = this.getHardwareProfile();
    const ratio = profile.totalMemoryGB / Math.max(modelSizeGB, 1);
    return {
      tokensPerSecond: Math.max(1, Math.round(ratio * 10)),
      firstTokenLatencyMs: Math.round(1000 / Math.max(1, ratio)),
      memoryUsageGB: modelSizeGB * 1.2 + (contextLength / 1024) * 0.1,
    };
  }
}

export const hardwareOptimizerService = HardwareOptimizerService.getInstance();
