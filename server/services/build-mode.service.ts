import { BaseService, ManagedMap } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";

export type BuildMode = "quick-fix" | "build" | "deep-build";

interface BuildModeProfile {
  mode: BuildMode;
  label: string;
  description: string;
  estimatedTime: string;
  maxTokens: number;
  temperature: number;
  skipDecomposition: boolean;
  skipMultiPass: boolean;
  skipBestOfN: boolean;
  skipQualityPipeline: boolean;
  skipWebSearch: boolean;
  enableContinuousWork: boolean;
  bestOfNCount: number;
  promptPrefix: string;
  promptConstraints: string[];
}

const BUILD_MODE_PROFILES: Record<BuildMode, BuildModeProfile> = {
  "quick-fix": {
    mode: "quick-fix",
    label: "Quick Fix",
    description: "Fast, scoped changes — color tweaks, text edits, single-component fixes",
    estimatedTime: "10-60s",
    maxTokens: 2048,
    temperature: 0.15,
    skipDecomposition: true,
    skipMultiPass: true,
    skipBestOfN: true,
    skipQualityPipeline: true,
    skipWebSearch: true,
    enableContinuousWork: false,
    bestOfNCount: 1,
    promptPrefix: "Make a quick, targeted edit. Focus only on the specific change requested.",
    promptConstraints: [
      "Edit only the files directly related to the request",
      "Do not refactor unrelated code",
      "Skip documentation and test generation",
      "Keep changes minimal and focused",
      "Prioritize speed over comprehensiveness",
    ],
  },
  "build": {
    mode: "build",
    label: "Build",
    description: "Full generation — smart routing, decomposition, quality pipeline, auto-fix",
    estimatedTime: "1-10min",
    maxTokens: 8192,
    temperature: 0.3,
    skipDecomposition: false,
    skipMultiPass: false,
    skipBestOfN: false,
    skipQualityPipeline: false,
    skipWebSearch: false,
    enableContinuousWork: false,
    bestOfNCount: 3,
    promptPrefix: "Build a comprehensive, production-ready solution.",
    promptConstraints: [
      "Generate complete implementations with error handling",
      "Include TypeScript types",
      "Consider edge cases",
      "Follow best practices",
    ],
  },
  "deep-build": {
    mode: "deep-build",
    label: "Deep Build",
    description: "Complex multi-feature builds — aggressive decomposition, multi-pass, iterative refinement",
    estimatedTime: "10-30min",
    maxTokens: 16384,
    temperature: 0.4,
    skipDecomposition: false,
    skipMultiPass: false,
    skipBestOfN: false,
    skipQualityPipeline: false,
    skipWebSearch: false,
    enableContinuousWork: true,
    bestOfNCount: 5,
    promptPrefix: "Build a comprehensive, multi-feature application with careful architecture.",
    promptConstraints: [
      "Generate complete implementations with error handling",
      "Include TypeScript types and documentation",
      "Consider edge cases and performance",
      "Apply decomposition for complex features",
      "Use multi-pass refinement for quality",
      "Add appropriate tests",
    ],
  },
};

class BuildModeService extends BaseService {
  private static instance: BuildModeService;
  private readonly MAX_HISTORY = 500;
  private currentMode: BuildMode = "build";
  private projectModes: ManagedMap<string, BuildMode>;
  private modeHistory: Array<{ projectId: string; mode: BuildMode; timestamp: Date; reason?: string }> = [];

  private constructor() {
    super("BuildModeService");
    this.projectModes = this.createManagedMap<string, BuildMode>({ maxSize: 200, strategy: "lru" });
  }

  static getInstance(): BuildModeService {
    if (!BuildModeService.instance) {
      BuildModeService.instance = new BuildModeService();
    }
    return BuildModeService.instance;
  }

  setMode(mode: BuildMode, projectId?: string, reason?: string): void {
    if (projectId) {
      this.projectModes.set(projectId, mode);
    } else {
      this.currentMode = mode;
    }

    this.modeHistory.push({
      projectId: projectId || "global",
      mode,
      timestamp: new Date(),
      reason,
    });
    this.evictHistoryIfNeeded();
    this.log("Build mode changed", { mode, projectId, reason });
  }

  private evictHistoryIfNeeded(): void {
    if (this.modeHistory.length > this.MAX_HISTORY) {
      this.modeHistory = this.modeHistory.slice(-this.MAX_HISTORY);
    }
  }

  destroy(): void {
    this.projectModes.clear();
    this.modeHistory = [];
    this.log("BuildModeService shut down");
  }

  getMode(projectId?: string): BuildMode {
    if (projectId && this.projectModes.has(projectId)) {
      return this.projectModes.get(projectId)!;
    }
    return this.currentMode;
  }

  getProfile(projectId?: string): BuildModeProfile {
    const mode = this.getMode(projectId);
    return { ...BUILD_MODE_PROFILES[mode] };
  }

  getProfileForMode(mode: BuildMode): BuildModeProfile {
    return { ...BUILD_MODE_PROFILES[mode] };
  }

  getAllProfiles(): BuildModeProfile[] {
    return Object.values(BUILD_MODE_PROFILES).map(p => ({ ...p }));
  }

  autoDetectMode(prompt: string, complexityScore?: number): BuildMode {
    if (complexityScore !== undefined) {
      if (complexityScore <= 3) return "quick-fix";
      if (complexityScore <= 7) return "build";
      return "deep-build";
    }

    const quickIndicators = [
      "fix", "change color", "update text", "modify", "tweak", "adjust",
      "rename", "remove", "delete", "quick", "simple",
      "just", "only", "small", "minor", "typo", "bug",
    ];

    const deepIndicators = [
      "full application", "complete app", "multi-page", "dashboard with",
      "complex", "comprehensive", "entire", "rebuild", "overhaul",
      "architecture", "multiple features", "full-stack",
    ];

    const lowerPrompt = prompt.toLowerCase();

    const quickScore = quickIndicators.filter(i => lowerPrompt.includes(i)).length;
    const deepScore = deepIndicators.filter(i => lowerPrompt.includes(i)).length;

    if (quickScore > deepScore && prompt.length < 200) return "quick-fix";
    if (deepScore > quickScore || prompt.length > 500) return "deep-build";
    return "build";
  }

  getPromptModifiers(projectId?: string): {
    prefix: string;
    suffix: string;
    constraints: string[];
  } {
    const profile = this.getProfile(projectId);
    return {
      prefix: profile.promptPrefix,
      suffix: profile.mode === "quick-fix"
        ? "Keep changes minimal and focused. Do not refactor unrelated code."
        : "Ensure all best practices are followed and the solution is complete.",
      constraints: profile.promptConstraints,
    };
  }

  shouldSkipService(serviceName: string, projectId?: string): boolean {
    const profile = this.getProfile(projectId);
    if (profile.mode === "build" || profile.mode === "deep-build") return false;
    const skipInQuickFix = [
      "auto-documentation", "test-coverage", "bundle-optimizer",
      "accessibility-checker", "performance-profiler",
    ];
    return skipInQuickFix.includes(serviceName);
  }

  getModeHistory(projectId?: string, limit: number = 20): typeof this.modeHistory {
    let history = this.modeHistory;
    if (projectId) {
      history = history.filter(h => h.projectId === projectId);
    }
    return history.slice(-limit);
  }

  getStats(): {
    currentMode: BuildMode;
    projectCount: number;
    modeUsage: Record<BuildMode, number>;
  } {
    const usage: Record<BuildMode, number> = { "quick-fix": 0, "build": 0, "deep-build": 0 };
    for (const h of this.modeHistory) {
      usage[h.mode]++;
    }
    return {
      currentMode: this.currentMode,
      projectCount: this.projectModes.size,
      modeUsage: usage,
    };
  }

  getFastSettings() {
    return {
      maxTokens: BUILD_MODE_PROFILES["quick-fix"].maxTokens,
      temperature: BUILD_MODE_PROFILES["quick-fix"].temperature,
      skipServices: ["auto-documentation", "test-coverage", "bundle-optimizer", "accessibility-checker", "performance-profiler"],
      focusOnFiles: true,
      singleFileEdits: true,
    };
  }

  setFastSettings(_settings: Record<string, unknown>): void {
    this.log("Fast settings update (no-op, using profile)");
  }

  getFullSettings() {
    return {
      maxTokens: BUILD_MODE_PROFILES["build"].maxTokens,
      temperature: BUILD_MODE_PROFILES["build"].temperature,
      enableAllServices: true,
      generateTests: true,
      generateDocs: true,
      runValidation: true,
    };
  }

  setFullSettings(_settings: Record<string, unknown>): void {
    this.log("Full settings update (no-op, using profile)");
  }

  getConfig(projectId?: string) {
    const profile = this.getProfile(projectId);
    return {
      mode: profile.mode,
      maxTokens: profile.maxTokens,
      temperature: profile.temperature,
      enabledServices: profile.mode === "quick-fix" ? [] : ["all"],
      estimatedTime: profile.estimatedTime,
      description: profile.description,
    };
  }
}

export const buildModeService = lazyService(() => BuildModeService.getInstance());
