import { BaseService } from "../lib/base-service";
import os from "os";

interface QuantizationProfile {
  level: string;
  bitsPerWeight: number;
  qualityRetention: number;
  recommendedContextMultiplier: number;
}

interface ModelQuantizationInfo {
  modelName: string;
  detectedLevel: string;
  profile: QuantizationProfile;
  estimatedVRAMMB: number;
  effectiveContextWindow: number;
  baseContextWindow: number;
  canExtendContext: boolean;
}

const QUANT_PROFILES: Record<string, QuantizationProfile> = {
  f32: { level: "f32", bitsPerWeight: 32, qualityRetention: 1.0, recommendedContextMultiplier: 1.0 },
  f16: { level: "f16", bitsPerWeight: 16, qualityRetention: 0.99, recommendedContextMultiplier: 1.0 },
  q8_0: { level: "q8_0", bitsPerWeight: 8, qualityRetention: 0.97, recommendedContextMultiplier: 1.0 },
  q6_k: { level: "q6_k", bitsPerWeight: 6, qualityRetention: 0.95, recommendedContextMultiplier: 1.0 },
  q5_k_m: { level: "q5_k_m", bitsPerWeight: 5, qualityRetention: 0.93, recommendedContextMultiplier: 0.95 },
  q5_k_s: { level: "q5_k_s", bitsPerWeight: 5, qualityRetention: 0.92, recommendedContextMultiplier: 0.95 },
  q4_k_m: { level: "q4_k_m", bitsPerWeight: 4, qualityRetention: 0.90, recommendedContextMultiplier: 0.9 },
  q4_k_s: { level: "q4_k_s", bitsPerWeight: 4, qualityRetention: 0.88, recommendedContextMultiplier: 0.9 },
  q4_0: { level: "q4_0", bitsPerWeight: 4, qualityRetention: 0.85, recommendedContextMultiplier: 0.85 },
  q3_k_m: { level: "q3_k_m", bitsPerWeight: 3, qualityRetention: 0.82, recommendedContextMultiplier: 0.8 },
  q3_k_s: { level: "q3_k_s", bitsPerWeight: 3, qualityRetention: 0.78, recommendedContextMultiplier: 0.75 },
  q2_k: { level: "q2_k", bitsPerWeight: 2, qualityRetention: 0.65, recommendedContextMultiplier: 0.7 },
  iq4_xs: { level: "iq4_xs", bitsPerWeight: 4, qualityRetention: 0.87, recommendedContextMultiplier: 0.85 },
  iq3_xxs: { level: "iq3_xxs", bitsPerWeight: 3, qualityRetention: 0.70, recommendedContextMultiplier: 0.7 },
  unknown: { level: "unknown", bitsPerWeight: 16, qualityRetention: 1.0, recommendedContextMultiplier: 1.0 },
};

class QuantizationDetectorService extends BaseService {
  private static instance: QuantizationDetectorService;
  private infoCache: Map<string, ModelQuantizationInfo> = new Map();

  private constructor() {
    super("QuantizationDetectorService");
  }

  static getInstance(): QuantizationDetectorService {
    if (!QuantizationDetectorService.instance) {
      QuantizationDetectorService.instance = new QuantizationDetectorService();
    }
    return QuantizationDetectorService.instance;
  }

  destroy(): void {
    this.infoCache.clear();
  }

  clearCache(): void {
    this.infoCache.clear();
  }

  detectQuantizationLevel(modelName: string): string {
    const lower = modelName.toLowerCase();

    const patterns: [RegExp, string][] = [
      [/\biq3[_-]xxs\b/, "iq3_xxs"],
      [/\biq4[_-]xs\b/, "iq4_xs"],
      [/\bf32\b|\bfp32\b/, "f32"],
      [/\bf16\b|\bfp16\b/, "f16"],
      [/\bq8[_-]0\b/, "q8_0"],
      [/\bq6[_-]k\b/, "q6_k"],
      [/\bq5[_-]k[_-]m\b/, "q5_k_m"],
      [/\bq5[_-]k[_-]s\b/, "q5_k_s"],
      [/\bq4[_-]k[_-]m\b/, "q4_k_m"],
      [/\bq4[_-]k[_-]s\b/, "q4_k_s"],
      [/\bq4[_-]0\b/, "q4_0"],
      [/\bq3[_-]k[_-]m\b/, "q3_k_m"],
      [/\bq3[_-]k[_-]s\b/, "q3_k_s"],
      [/\bq2[_-]k\b/, "q2_k"],
      [/\bq4\b/, "q4_0"],
    ];

    for (const [regex, level] of patterns) {
      if (regex.test(lower)) return level;
    }

    return "unknown";
  }

  detectModelSize(modelName: string): number {
    const lower = modelName.toLowerCase();
    const match = lower.match(/(\d+(?:\.\d+)?)b\b/);
    if (match) return parseFloat(match[1]);
    if (lower.includes("large")) return 13;
    if (lower.includes("small")) return 3;
    return 7;
  }

  getQuantizationProfile(level: string): QuantizationProfile {
    return QUANT_PROFILES[level] || QUANT_PROFILES["unknown"];
  }

  estimateVRAMUsage(modelName: string): number {
    const sizeGB = this.detectModelSize(modelName);
    const level = this.detectQuantizationLevel(modelName);
    const profile = this.getQuantizationProfile(level);
    return Math.round(sizeGB * (profile.bitsPerWeight / 16) * 1024);
  }

  getModelQuantizationInfo(modelName: string, baseContextWindow = 8192): ModelQuantizationInfo {
    const cacheKey = `${modelName}::${baseContextWindow}`;
    if (this.infoCache.has(cacheKey)) return this.infoCache.get(cacheKey)!;

    const level = this.detectQuantizationLevel(modelName);
    const profile = this.getQuantizationProfile(level);
    const estimatedVRAMMB = this.estimateVRAMUsage(modelName);
    const effectiveContextWindow = Math.round(baseContextWindow * profile.recommendedContextMultiplier);

    const info: ModelQuantizationInfo = {
      modelName,
      detectedLevel: level,
      profile,
      estimatedVRAMMB,
      effectiveContextWindow,
      baseContextWindow,
      canExtendContext: profile.bitsPerWeight <= 4,
    };

    this.infoCache.set(cacheKey, info);
    return info;
  }

  calculateContextAdjustment(
    modelName: string,
    requestedContext: number
  ): {
    originalContext: number;
    adjustedContext: number;
    maxSafeContext: number;
    memoryHeadroom: number;
    recommendation: string;
  } {
    const info = this.getModelQuantizationInfo(modelName);
    const maxSafe = info.effectiveContextWindow;
    const adjusted = Math.min(requestedContext, maxSafe);
    const headroom = maxSafe - adjusted;

    return {
      originalContext: requestedContext,
      adjustedContext: adjusted,
      maxSafeContext: maxSafe,
      memoryHeadroom: headroom,
      recommendation:
        adjusted < requestedContext
          ? `Reduced context from ${requestedContext} to ${adjusted} for ${info.detectedLevel} quantization`
          : "Context is within safe limits",
    };
  }

  getOptimalQuantizationForTask(taskType: string, modelSizeGB: number): string {
    if (taskType === "coding" || taskType === "code") {
      return modelSizeGB <= 7 ? "q5_k_m" : "q4_k_m";
    }
    return modelSizeGB <= 7 ? "q4_k_m" : "q3_k_m";
  }

  getSystemInfo(): {
    systemMemoryMB: number;
    reservedMemoryMB: number;
    availableMemoryMB: number;
  } {
    const systemMemoryMB = Math.round(os.totalmem() / (1024 * 1024));
    const reservedMemoryMB = Math.round(systemMemoryMB * 0.2);
    return {
      systemMemoryMB,
      reservedMemoryMB,
      availableMemoryMB: systemMemoryMB - reservedMemoryMB,
    };
  }
}

export const quantizationDetectorService = QuantizationDetectorService.getInstance();
