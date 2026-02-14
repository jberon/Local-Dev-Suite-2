import { BaseService, ManagedMap } from "../lib/base-service";
import logger from "../lib/logger";

interface ErrorPattern {
  id: string;
  modelId: string;
  errorType: string;
  description: string;
  occurrences: number;
  lastSeen: number;
  correction: string;
  severity: "critical" | "major" | "minor";
}

interface ModelErrorProfile {
  modelId: string;
  totalGenerations: number;
  totalErrors: number;
  errorRate: number;
  topPatterns: ErrorPattern[];
  lastUpdated: number;
}

interface LearningResult {
  promptInjection: string | null;
  patternsApplied: number;
  modelProfile: ModelErrorProfile | null;
}

const SEVERITY_MAP: Record<string, "critical" | "major" | "minor"> = {
  "missing-key": "major",
  "infinite-loop": "critical",
  "broken-jsx": "critical",
  "missing-render": "critical",
  "stale-closure": "major",
  "mutation": "major",
  "import-used": "minor",
  "truncated": "critical",
  "unbalanced-brackets": "critical",
  "wrong-hook-usage": "major",
  "unknown": "minor",
};

const CORRECTION_MAP: Record<string, string> = {
  "missing-key": "CRITICAL: Always add unique key={id} props when rendering lists with .map(). Never use array index as key.",
  "infinite-loop": "CRITICAL: Always include a dependency array in useEffect. An empty array [] means run once. Never setState unconditionally inside useEffect.",
  "broken-jsx": "CRITICAL: Ensure all JSX is valid. Every opening tag must have a matching closing tag or be self-closing. Wrap adjacent elements in a fragment <>...</>.",
  "missing-render": "CRITICAL: Always include ReactDOM.createRoot(document.getElementById('root')).render(<App />) at the end of the code.",
  "stale-closure": "CRITICAL: Use functional updates for setState inside closures and effects: setState(prev => prev + 1). Add all dependencies to useEffect dependency arrays.",
  "mutation": "CRITICAL: Never mutate state directly. Never use .push(), .splice(), or direct assignment on state. Always create new arrays/objects: [...arr, item] or {...obj, key: val}.",
  "import-used": "CRITICAL: Do NOT use import statements. All hooks (useState, useEffect, useRef, etc.) are available globally. Do NOT write import React or import anything.",
  "truncated": "CRITICAL: Always output the COMPLETE code. Never stop mid-function. Ensure every function, component, and block is fully closed. End with the ReactDOM render call.",
  "unbalanced-brackets": "CRITICAL: Ensure all brackets, braces, and parentheses are balanced. Every { must have a matching }. Every ( must have a matching ). Every [ must have a matching ].",
  "wrong-hook-usage": "CRITICAL: Only call hooks at the top level of function components. Never call hooks inside loops, conditions, or nested functions. Always use the same order of hook calls.",
};

class ErrorPatternLearningService extends BaseService {
  private static instance: ErrorPatternLearningService | null = null;
  private errorPatterns: ManagedMap<string, ErrorPattern[]>;
  private generationCounts: ManagedMap<string, { total: number; errors: number }>;

  private constructor() {
    super("ErrorPatternLearningService");
    this.errorPatterns = this.createManagedMap<string, ErrorPattern[]>({ maxSize: 200, strategy: "lru" });
    this.generationCounts = this.createManagedMap<string, { total: number; errors: number }>({ maxSize: 200, strategy: "lru" });
  }

  static getInstance(): ErrorPatternLearningService {
    if (!ErrorPatternLearningService.instance) {
      ErrorPatternLearningService.instance = new ErrorPatternLearningService();
    }
    return ErrorPatternLearningService.instance;
  }

  destroy(): void {
    this.errorPatterns.clear();
    this.generationCounts.clear();
    ErrorPatternLearningService.instance = null;
    logger.info("ErrorPatternLearningService destroyed");
  }

  recordError(modelId: string, errorType: string, errorMessage: string): void {
    const patterns = this.errorPatterns.get(modelId) || [];
    const existing = patterns.find(p => p.errorType === errorType);

    if (existing) {
      existing.occurrences++;
      existing.lastSeen = Date.now();
      existing.description = errorMessage;
    } else {
      patterns.push({
        id: `${modelId}-${errorType}-${Date.now()}`,
        modelId,
        errorType,
        description: errorMessage,
        occurrences: 1,
        lastSeen: Date.now(),
        correction: this.getCorrection(errorType),
        severity: SEVERITY_MAP[errorType] || "minor",
      });
    }

    this.errorPatterns.set(modelId, patterns);

    const counts = this.generationCounts.get(modelId) || { total: 0, errors: 0 };
    counts.total++;
    counts.errors++;
    this.generationCounts.set(modelId, counts);

    this.log("Error pattern recorded", { modelId, errorType, occurrences: existing?.occurrences || 1 });
  }

  recordSuccess(modelId: string): void {
    const counts = this.generationCounts.get(modelId) || { total: 0, errors: 0 };
    counts.total++;
    this.generationCounts.set(modelId, counts);
  }

  getModelProfile(modelId: string): ModelErrorProfile | null {
    const counts = this.generationCounts.get(modelId);
    if (!counts) return null;

    const patterns = this.errorPatterns.get(modelId) || [];
    const sorted = [...patterns].sort((a, b) => b.occurrences - a.occurrences);

    return {
      modelId,
      totalGenerations: counts.total,
      totalErrors: counts.errors,
      errorRate: counts.total > 0 ? counts.errors / counts.total : 0,
      topPatterns: sorted,
      lastUpdated: Date.now(),
    };
  }

  getPromptInjection(modelId: string, minOccurrences: number = 2): LearningResult {
    const profile = this.getModelProfile(modelId);
    if (!profile) {
      return { promptInjection: null, patternsApplied: 0, modelProfile: null };
    }

    const qualifying = profile.topPatterns.filter(p => p.occurrences >= minOccurrences);
    if (qualifying.length === 0) {
      return { promptInjection: null, patternsApplied: 0, modelProfile: profile };
    }

    const warnings = qualifying.map(p => `- ${p.correction}`).join("\n");
    const promptInjection = `\n\n=== MODEL-SPECIFIC WARNINGS (based on ${profile.totalErrors} previous errors) ===\n${warnings}\n=== END WARNINGS ===`;

    return {
      promptInjection,
      patternsApplied: qualifying.length,
      modelProfile: profile,
    };
  }

  augmentSystemPrompt(basePrompt: string, modelId: string): string {
    const result = this.getPromptInjection(modelId);
    if (!result.promptInjection) {
      return basePrompt;
    }
    this.log("Augmenting system prompt with error pattern warnings", {
      modelId,
      patternsApplied: result.patternsApplied,
    });
    return basePrompt + result.promptInjection;
  }

  getErrorTypeFromMessage(errorMessage: string): string {
    const msg = errorMessage.toLowerCase();

    if (msg.includes("missing key") || msg.includes("key prop")) return "missing-key";
    if (msg.includes("infinite") || msg.includes("loop") || msg.includes("maximum update")) return "infinite-loop";
    if (msg.includes("jsx") || msg.includes("unexpected token <")) return "broken-jsx";
    if (msg.includes("render") || msg.includes("createroot")) return "missing-render";
    if (msg.includes("closure") || msg.includes("stale")) return "stale-closure";
    if (msg.includes("mutate") || msg.includes("directly") || msg.includes("push")) return "mutation";
    if (msg.includes("import")) return "import-used";
    if (msg.includes("truncated") || msg.includes("incomplete")) return "truncated";
    if (msg.includes("brace") || msg.includes("bracket") || msg.includes("paren") || msg.includes("mismatch")) return "unbalanced-brackets";
    if (msg.includes("hook") || msg.includes("usestate") || msg.includes("useeffect")) return "wrong-hook-usage";

    return "unknown";
  }

  getCorrection(errorType: string): string {
    return CORRECTION_MAP[errorType] || "Review the generated code carefully for common errors.";
  }

  clearPatterns(modelId?: string): void {
    if (modelId) {
      this.errorPatterns.delete(modelId);
      this.generationCounts.delete(modelId);
      this.log("Cleared patterns for model", { modelId });
    } else {
      this.errorPatterns.clear();
      this.generationCounts.clear();
      this.log("Cleared all error patterns");
    }
  }

  getAllProfiles(): ModelErrorProfile[] {
    const profiles: ModelErrorProfile[] = [];
    for (const modelId of this.generationCounts.keys()) {
      const profile = this.getModelProfile(modelId);
      if (profile) {
        profiles.push(profile);
      }
    }
    return profiles;
  }
}

export const errorPatternLearningService = ErrorPatternLearningService.getInstance();
