import { BaseService, ManagedMap } from "../lib/base-service";
import logger from "../lib/logger";
import { codeRunnerService, type RunResult, type ParsedError } from "./code-runner.service";
import { projectMemoryService } from "./project-memory.service";
import { runtimeFeedbackService, type RuntimeError } from "./runtime-feedback.service";
import { localModelOptimizerService } from "./local-model-optimizer.service";
import { errorLearningService } from "./error-learning.service";
import { liveSyntaxValidatorService } from "./live-syntax-validator.service";
import { codeStyleEnforcerService } from "./code-style-enforcer.service";
import { getErrorMessage } from "../lib/errors";
import * as fs from "fs/promises";
import * as path from "path";

// ============================================================================
// RUNTIME STRATEGY TYPES
// ============================================================================

export interface RuntimeErrorContext {
  errors: RuntimeError[];
  recentLogs: string[];
  affectedFiles: string[];
  errorHistory: string[];
}

export interface CodePatch {
  file: string;
  oldContent: string;
  newContent: string;
  lineStart?: number;
  lineEnd?: number;
  description: string;
}

export interface FixAttempt {
  id: string;
  iteration: number;
  error: ParsedError;
  fix: string;
  patch?: CodePatch;
  success: boolean;
  runResult: RunResult;
  timestamp: number;
}

export interface AutoFixSession {
  id: string;
  projectId: string;
  status: AutoFixStatus;
  maxIterations: number;
  currentIteration: number;
  originalErrors: ParsedError[];
  fixAttempts: FixAttempt[];
  resolvedErrors: ParsedError[];
  unresolvedErrors: ParsedError[];
  startedAt: number;
  completedAt?: number;
  totalTimeMs?: number;
}

export type AutoFixStatus =
  | "idle"
  | "analyzing"
  | "fixing"
  | "validating"
  | "completed"
  | "failed"
  | "max_iterations_reached";

export interface RuntimeFixStrategy {
  type: string;
  pattern: RegExp;
  fix: (error: ParsedError, context: FixContext) => Promise<string>;
  priority: number;
}

export interface FixContext {
  projectId: string;
  fileContent?: string;
  relatedFiles?: string[];
  recentChanges?: string[];
}

type LLMFixFunction = (prompt: string, context: any) => Promise<string>;
type LLMCodePatchFunction = (error: ParsedError, fileContent: string, context: any) => Promise<CodePatch | null>;

// ============================================================================
// STATIC STRATEGY TYPES
// ============================================================================

export interface StaticFixAttempt {
  attemptNumber: number;
  errors: Array<{ line: number; message: string; severity: string }>;
  fixPrompt: string;
  fixedCode: string | null;
  success: boolean;
  durationMs: number;
  strategy: StaticFixStrategy;
}

export interface StaticFixResult {
  originalCode: string;
  finalCode: string;
  wasFixed: boolean;
  totalAttempts: number;
  attempts: StaticFixAttempt[];
  errorsFound: number;
  errorsFixed: number;
  warningsFound: number;
  modelUsed?: string;
  filePath?: string;
  durationMs: number;
}

export interface StaticFixSession {
  id: string;
  startedAt: Date;
  completedAt?: Date;
  result: StaticFixResult;
  config: FixConfig;
}

export interface FixConfig {
  maxRetries: number;
  autoFormat: boolean;
  strictMode: boolean;
  enableLearning: boolean;
  fixStrategies: StaticFixStrategy[];
}

export type StaticFixStrategy =
  | "syntax-targeted"
  | "error-pattern-match"
  | "full-rewrite-section"
  | "style-enforcement"
  | "import-resolution";

interface PreGenerationEnhancement {
  enhancedPrompt: string;
  preventionRules: string[];
  modelSpecificWarnings: string[];
  injectedExamples: string[];
  totalInjectedTokens: number;
}

interface FixHistoryEntry {
  sessionId: string;
  timestamp: Date;
  filePath?: string;
  modelUsed?: string;
  errorsFound: number;
  errorsFixed: number;
  attempts: number;
  success: boolean;
  strategies: StaticFixStrategy[];
  errorCategories: string[];
}

export interface FixStatistics {
  totalSessions: number;
  totalErrors: number;
  totalFixed: number;
  fixRate: number;
  averageAttempts: number;
  averageDurationMs: number;
  strategyEffectiveness: Record<StaticFixStrategy, { attempts: number; successes: number; rate: number }>;
  modelFixRates: Record<string, { errors: number; fixed: number; rate: number }>;
  topErrorCategories: Array<{ category: string; count: number; fixRate: number }>;
  recentTrend: { improving: boolean; recentFixRate: number; overallFixRate: number };
}

// ============================================================================
// UNIFIED TYPES
// ============================================================================

export interface UnifiedFixOptions {
  maxIterations?: number;
  filePath?: string;
  modelUsed?: string;
  staticConfig?: Partial<FixConfig>;
}

export interface UnifiedFixResult {
  staticResult?: StaticFixResult;
  runtimeSession?: AutoFixSession;
}

export interface UnifiedStats {
  runtime: {
    activeSessions: number;
  };
  static: FixStatistics;
}

// ============================================================================
// UNIFIED AUTO-FIX SERVICE
// ============================================================================

class UnifiedAutoFixService extends BaseService {
  // --- Runtime strategy state ---
  private runtimeSessions: ManagedMap<string, AutoFixSession>;
  private runtimeStrategies: RuntimeFixStrategy[] = [];
  private llmFixFunction?: LLMFixFunction;
  private llmCodePatchFunction?: LLMCodePatchFunction;
  private projectsBaseDir: string = process.cwd();
  private defaultMaxIterations = 5;

  // --- Static strategy state ---
  private defaultConfig: FixConfig;
  private fixHistory: FixHistoryEntry[];
  private staticSessions: ManagedMap<string, StaticFixSession>;
  private maxHistorySize = 1000;
  private categoryFixTracking: ManagedMap<string, { found: number; fixed: number }>;

  constructor() {
    super("UnifiedAutoFixService");

    this.runtimeSessions = this.createManagedMap<string, AutoFixSession>({ maxSize: 500, strategy: "lru" });
    this.initializeRuntimeStrategies();

    this.defaultConfig = {
      maxRetries: 3,
      autoFormat: true,
      strictMode: false,
      enableLearning: true,
      fixStrategies: [
        "syntax-targeted",
        "error-pattern-match",
        "style-enforcement",
        "import-resolution",
        "full-rewrite-section",
      ],
    };
    this.fixHistory = [];
    this.staticSessions = this.createManagedMap<string, StaticFixSession>({ maxSize: 500, strategy: "lru" });
    this.categoryFixTracking = this.createManagedMap<string, { found: number; fixed: number }>({ maxSize: 200, strategy: "lru" });
  }

  // ============================================================================
  // UNIFIED FACADE METHODS
  // ============================================================================

  async fixRuntime(
    projectId: string,
    options: { maxIterations?: number } = {}
  ): Promise<AutoFixSession> {
    logger.info("Unified: runtime fix", { service: this.serviceName, projectId });
    return this.startAutoFixSession(projectId, options);
  }

  fixStatic(
    code: string,
    options: { filePath?: string; modelUsed?: string; config?: Partial<FixConfig> } = {}
  ): StaticFixResult {
    logger.info("Unified: static fix", { service: this.serviceName, filePath: options.filePath });
    return this.validateAndFix(code, options.filePath, options.modelUsed, options.config);
  }

  async fixAll(
    projectId: string,
    code: string,
    options: UnifiedFixOptions = {}
  ): Promise<UnifiedFixResult> {
    logger.info("Unified: fixAll (static then runtime)", { service: this.serviceName, projectId });

    const staticResult = this.fixStatic(code, {
      filePath: options.filePath,
      modelUsed: options.modelUsed,
      config: options.staticConfig,
    });

    const runtimeSession = await this.fixRuntime(projectId, {
      maxIterations: options.maxIterations,
    });

    return { staticResult, runtimeSession };
  }

  getStats(): UnifiedStats {
    return { runtime: { activeSessions: this.runtimeSessions.size }, static: this.getStatistics() };
  }

  // ============================================================================
  // RUNTIME STRATEGY — Configuration
  // ============================================================================

  setLLMFixFunction(fn: LLMFixFunction): void {
    this.llmFixFunction = fn;
    this.log("LLM fix function registered");
  }

  setLLMCodePatchFunction(fn: LLMCodePatchFunction): void {
    this.llmCodePatchFunction = fn;
    this.log("LLM code patch function registered");
  }

  setProjectsBaseDir(dir: string): void {
    this.projectsBaseDir = dir;
  }

  // ============================================================================
  // RUNTIME STRATEGY — File I/O
  // ============================================================================

  async readFileContent(projectId: string, filePath: string): Promise<string | null> {
    try {
      const fullPath = path.join(this.projectsBaseDir, "projects", projectId, filePath);
      const content = await fs.readFile(fullPath, "utf-8");
      return content;
    } catch (e: unknown) {
      this.logWarn("Failed to read file for patching", { projectId, filePath, error: getErrorMessage(e) });
      return null;
    }
  }

  async applyCodePatch(projectId: string, patch: CodePatch): Promise<boolean> {
    try {
      const fullPath = path.join(this.projectsBaseDir, "projects", projectId, patch.file);

      let currentContent: string;
      try {
        currentContent = await fs.readFile(fullPath, "utf-8");
      } catch (e: unknown) {
        this.logError("Cannot read file for patching", { file: patch.file, error: getErrorMessage(e) });
        return false;
      }

      if (patch.oldContent && !currentContent.includes(patch.oldContent)) {
        this.logWarn("Old content mismatch, applying full replacement", { file: patch.file });
      }

      let newContent: string;
      if (patch.lineStart !== undefined && patch.lineEnd !== undefined) {
        const lines = currentContent.split("\n");
        const beforeLines = lines.slice(0, patch.lineStart - 1);
        const afterLines = lines.slice(patch.lineEnd);
        const patchLines = patch.newContent.split("\n");
        newContent = [...beforeLines, ...patchLines, ...afterLines].join("\n");
      } else if (patch.oldContent) {
        newContent = currentContent.replace(patch.oldContent, patch.newContent);
      } else {
        newContent = patch.newContent;
      }

      await fs.writeFile(fullPath, newContent, "utf-8");

      this.log("Code patch applied successfully", {
        file: patch.file,
        description: patch.description
      });

      return true;
    } catch (e: unknown) {
      this.logError("Failed to apply code patch", { file: patch.file, error: getErrorMessage(e) });
      return false;
    }
  }

  // ============================================================================
  // RUNTIME STRATEGY — Patch Generation
  // ============================================================================

  async generateCodePatch(
    projectId: string,
    error: ParsedError,
    context: FixContext
  ): Promise<CodePatch | null> {
    if (!error.file) {
      this.logWarn("Cannot generate patch without file path");
      return null;
    }

    const fileContent = await this.readFileContent(projectId, error.file);
    if (!fileContent) {
      return null;
    }

    if (this.llmCodePatchFunction) {
      try {
        const patch = await this.llmCodePatchFunction(error, fileContent, context);
        if (patch) {
          return patch;
        }
      } catch (e: unknown) {
        this.logWarn("LLM patch generation failed, trying rule-based", { error: getErrorMessage(e) });
      }
    }

    return this.generateRuleBasedPatch(error, fileContent, context);
  }

  private generateRuleBasedPatch(
    error: ParsedError,
    fileContent: string,
    _context: FixContext
  ): CodePatch | null {
    const lines = fileContent.split("\n");
    const errorLine = error.line ? lines[error.line - 1] : null;

    if (error.type === "import" || /Cannot find module|is not defined/i.test(error.message)) {
      const moduleMatch = error.message.match(/Cannot find module ['"](.+?)['"]/);
      const identifierMatch = error.message.match(/['"](.+?)['"] is not defined/);

      if (moduleMatch || identifierMatch) {
        const name = moduleMatch?.[1] || identifierMatch?.[1];
        const importStatement = `import { ${name} } from "./${name}";\n`;

        const firstImportIndex = lines.findIndex(l => l.startsWith("import"));
        const insertLine = firstImportIndex >= 0 ? firstImportIndex : 0;

        return {
          file: error.file!,
          oldContent: lines[insertLine],
          newContent: importStatement + lines[insertLine],
          lineStart: insertLine + 1,
          lineEnd: insertLine + 1,
          description: `Add missing import for ${name}`
        };
      }
    }

    if (error.type === "type" && /Object is possibly ['"]?(null|undefined)/i.test(error.message)) {
      if (errorLine && error.line) {
        const fixedLine = errorLine.replace(/(\w+)\.(\w+)/g, "$1?.$2");
        if (fixedLine !== errorLine) {
          return {
            file: error.file!,
            oldContent: errorLine,
            newContent: fixedLine,
            lineStart: error.line,
            lineEnd: error.line,
            description: "Add optional chaining for null safety"
          };
        }
      }
    }

    if (error.type === "type" && /Type '.*' is not assignable/i.test(error.message)) {
      if (errorLine && error.line) {
        const fixedLine = errorLine.replace(/= (.+?);/, "= $1 as any;");
        if (fixedLine !== errorLine) {
          return {
            file: error.file!,
            oldContent: errorLine,
            newContent: fixedLine,
            lineStart: error.line,
            lineEnd: error.line,
            description: "Add type assertion to fix type mismatch"
          };
        }
      }
    }

    if (error.type === "syntax" && /Missing semicolon/i.test(error.message)) {
      if (errorLine && error.line && !errorLine.trimEnd().endsWith(";")) {
        return {
          file: error.file!,
          oldContent: errorLine,
          newContent: errorLine + ";",
          lineStart: error.line,
          lineEnd: error.line,
          description: "Add missing semicolon"
        };
      }
    }

    return null;
  }

  applyFixToCode(code: string, patch: CodePatch): string {
    if (patch.lineStart !== undefined && patch.lineEnd !== undefined) {
      const lines = code.split("\n");
      const beforeLines = lines.slice(0, patch.lineStart - 1);
      const afterLines = lines.slice(patch.lineEnd);
      const patchLines = patch.newContent.split("\n");
      return [...beforeLines, ...patchLines, ...afterLines].join("\n");
    } else if (patch.oldContent) {
      return code.replace(patch.oldContent, patch.newContent);
    }
    return patch.newContent;
  }

  // ============================================================================
  // RUNTIME STRATEGY — Fix Strategies
  // ============================================================================

  private initializeRuntimeStrategies(): void {
    this.runtimeStrategies = [
      {
        type: "missing_import",
        pattern: /Cannot find module|is not defined/i,
        priority: 1,
        fix: async (error, _context) => {
          return `Add missing import for: ${error.message}`;
        }
      },
      {
        type: "type_mismatch",
        pattern: /Type '.*' is not assignable|Argument of type/i,
        priority: 2,
        fix: async (error, _context) => {
          return `Fix type mismatch: ${error.message}`;
        }
      },
      {
        type: "null_check",
        pattern: /Object is possibly 'null'|Object is possibly 'undefined'/i,
        priority: 3,
        fix: async (error, _context) => {
          return `Add null/undefined check: ${error.message}`;
        }
      },
      {
        type: "syntax_error",
        pattern: /Unexpected token|SyntaxError/i,
        priority: 1,
        fix: async (error, _context) => {
          return `Fix syntax error: ${error.message}`;
        }
      },
      {
        type: "missing_property",
        pattern: /Property '.*' does not exist/i,
        priority: 2,
        fix: async (error, _context) => {
          return `Add missing property: ${error.message}`;
        }
      }
    ];
  }

  // ============================================================================
  // RUNTIME STRATEGY — Session Management
  // ============================================================================

  async startAutoFixSession(
    projectId: string,
    options: { maxIterations?: number } = {}
  ): Promise<AutoFixSession> {
    const sessionId = this.generateId();
    const maxIterations = options.maxIterations || this.defaultMaxIterations;

    const session: AutoFixSession = {
      id: sessionId,
      projectId,
      status: "analyzing",
      maxIterations,
      currentIteration: 0,
      originalErrors: [],
      fixAttempts: [],
      resolvedErrors: [],
      unresolvedErrors: [],
      startedAt: Date.now()
    };

    this.runtimeSessions.set(sessionId, session);
    this.log("Auto-fix session started", { sessionId, projectId, maxIterations });

    return session;
  }

  async runFixLoop(
    sessionId: string,
    validateFn: () => Promise<RunResult>,
    applyFixFn: (fix: string, error: ParsedError) => Promise<boolean>
  ): Promise<AutoFixSession> {
    const session = this.runtimeSessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    this.log("Starting fix loop", { sessionId, maxIterations: session.maxIterations });

    let currentResult = await validateFn();
    session.originalErrors = [...currentResult.errors];
    session.unresolvedErrors = [...currentResult.errors];

    while (
      session.currentIteration < session.maxIterations &&
      session.unresolvedErrors.length > 0 &&
      session.status !== "failed"
    ) {
      session.currentIteration++;
      session.status = "fixing";

      this.log("Fix iteration starting", {
        sessionId,
        iteration: session.currentIteration,
        errorsRemaining: session.unresolvedErrors.length
      });

      const errorToFix = this.prioritizeError(session.unresolvedErrors);
      const fixContext = await this.buildFixContext(session.projectId, errorToFix);

      let fixSuggestion: string;
      try {
        fixSuggestion = await this.generateFix(errorToFix, fixContext);
      } catch (e: unknown) {
        this.logError("Failed to generate fix", { error: getErrorMessage(e) });
        continue;
      }

      const fixApplied = await applyFixFn(fixSuggestion, errorToFix);

      if (!fixApplied) {
        this.logWarn("Fix could not be applied", { sessionId, error: errorToFix.message });
        continue;
      }

      session.status = "validating";
      currentResult = await validateFn();

      const fixAttempt: FixAttempt = {
        id: this.generateId(),
        iteration: session.currentIteration,
        error: errorToFix,
        fix: fixSuggestion,
        success: currentResult.success || !currentResult.errors.some(
          e => e.message === errorToFix.message && e.file === errorToFix.file
        ),
        runResult: currentResult,
        timestamp: Date.now()
      };

      session.fixAttempts.push(fixAttempt);

      if (fixAttempt.success) {
        session.resolvedErrors.push(errorToFix);
        session.unresolvedErrors = session.unresolvedErrors.filter(
          e => !(e.message === errorToFix.message && e.file === errorToFix.file)
        );

        const newErrors = currentResult.errors.filter(
          e => !session.originalErrors.some(
            orig => orig.message === e.message && orig.file === e.file
          )
        );
        session.unresolvedErrors.push(...newErrors);

        this.log("Error fixed successfully", {
          sessionId,
          iteration: session.currentIteration,
          errorFixed: errorToFix.message.slice(0, 50)
        });
      } else {
        this.logWarn("Fix attempt failed", {
          sessionId,
          iteration: session.currentIteration,
          error: errorToFix.message.slice(0, 50)
        });
      }

      await projectMemoryService.recordChange(session.projectId, {
        type: "bugfix",
        description: `Auto-fix attempt ${session.currentIteration}: ${errorToFix.type} error`,
        files: errorToFix.file ? [errorToFix.file] : [],
        metrics: {
          filesChanged: 1,
          linesAdded: 0,
          linesRemoved: 0,
          tokensUsed: 0
        }
      });
    }

    session.completedAt = Date.now();
    session.totalTimeMs = session.completedAt - session.startedAt;

    if (session.unresolvedErrors.length === 0) {
      session.status = "completed";
    } else if (session.currentIteration >= session.maxIterations) {
      session.status = "max_iterations_reached";
    }

    this.log("Auto-fix session completed", {
      sessionId,
      status: session.status,
      iterations: session.currentIteration,
      resolved: session.resolvedErrors.length,
      unresolved: session.unresolvedErrors.length,
      totalTimeMs: session.totalTimeMs
    });

    return session;
  }

  private prioritizeError(errors: ParsedError[]): ParsedError {
    const priorityOrder: Record<string, number> = {
      syntax: 1,
      import: 2,
      reference: 3,
      type: 4,
      runtime: 5,
      unknown: 6
    };

    return [...errors].sort((a, b) => {
      const priorityA = priorityOrder[a.type] || 10;
      const priorityB = priorityOrder[b.type] || 10;
      return priorityA - priorityB;
    })[0];
  }

  private async buildFixContext(projectId: string, error: ParsedError): Promise<FixContext> {
    const context: FixContext = { projectId };

    if (error.file) {
      try {
        const relatedFiles = await projectMemoryService.getRelatedFiles(projectId, error.file);
        context.relatedFiles = relatedFiles;
      } catch (e: unknown) {
        this.logWarn("Failed to get related files", { projectId, file: error.file, error: getErrorMessage(e) });
      }
    }

    return context;
  }

  private async generateFix(error: ParsedError, context: FixContext): Promise<string> {
    for (const strategy of this.runtimeStrategies.sort((a, b) => a.priority - b.priority)) {
      if (strategy.pattern.test(error.message)) {
        return strategy.fix(error, context);
      }
    }

    if (this.llmFixFunction) {
      const prompt = this.buildLLMFixPrompt(error, context);
      return this.llmFixFunction(prompt, context);
    }

    return error.suggestion || `Fix ${error.type} error: ${error.message}`;
  }

  private buildLLMFixPrompt(error: ParsedError, _context: FixContext): string {
    let prompt = `Fix the following ${error.type} error:\n\n`;
    prompt += `Error: ${error.message}\n`;

    if (error.file) {
      prompt += `File: ${error.file}\n`;
    }
    if (error.line) {
      prompt += `Line: ${error.line}\n`;
    }
    if (error.suggestion) {
      prompt += `Suggestion: ${error.suggestion}\n`;
    }
    if (error.stack) {
      prompt += `Stack trace:\n${error.stack.slice(0, 500)}\n`;
    }

    prompt += "\nProvide the corrected code that fixes this error.";

    return prompt;
  }

  getSession(sessionId: string): AutoFixSession | undefined {
    return this.runtimeSessions.get(sessionId);
  }

  getSessionStatus(sessionId: string): {
    status: AutoFixStatus;
    progress: number;
    resolved: number;
    unresolved: number;
  } | null {
    const session = this.runtimeSessions.get(sessionId);
    if (!session) return null;

    return {
      status: session.status,
      progress: (session.currentIteration / session.maxIterations) * 100,
      resolved: session.resolvedErrors.length,
      unresolved: session.unresolvedErrors.length
    };
  }

  cancelSession(sessionId: string): void {
    const session = this.runtimeSessions.get(sessionId);
    if (session) {
      session.status = "failed";
      session.completedAt = Date.now();
      this.log("Auto-fix session cancelled", { sessionId });
    }
  }

  clearSession(sessionId: string): void {
    this.runtimeSessions.delete(sessionId);
  }

  private generateId(): string {
    return `fix_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // ============================================================================
  // RUNTIME STRATEGY — Runtime Error → LLM Prompt Integration
  // ============================================================================

  async collectRuntimeErrors(projectId: string): Promise<RuntimeErrorContext> {
    const errors = runtimeFeedbackService.getRecentErrors(projectId, 10);
    const logs = runtimeFeedbackService.getLogs(projectId, { limit: 20 });
    const recentLogs = logs.map((log: { level: string; message: string }) => `[${log.level}] ${log.message}`);

    const affectedFiles = Array.from(new Set(errors
      .filter((e: RuntimeError) => e.file)
      .map((e: RuntimeError) => e.file as string)));

    const errorHistory = errors.map((e: RuntimeError) =>
      `[${e.type}] ${e.message}${e.file ? ` in ${e.file}` : ''}${e.line ? `:${e.line}` : ''}`
    );

    return { errors, recentLogs, affectedFiles, errorHistory };
  }

  buildRuntimeErrorPrompt(
    basePrompt: string,
    errorContext: RuntimeErrorContext,
    fileContents: Map<string, string>,
    modelName?: string
  ): string {
    const sections: string[] = [];

    sections.push("# Runtime Error Fix Request\n");
    sections.push("## Errors Detected\n");

    for (const error of errorContext.errors.slice(0, 5)) {
      sections.push(`### ${error.type.toUpperCase()} Error`);
      sections.push(`**Message:** ${error.message}`);
      if (error.file) sections.push(`**File:** ${error.file}${error.line ? `:${error.line}` : ''}`);
      if (error.stack) sections.push(`**Stack:**\n\`\`\`\n${error.stack.slice(0, 500)}\n\`\`\``);
      sections.push("");
    }

    if (errorContext.affectedFiles.length > 0) {
      sections.push("## Affected File Contents\n");

      for (const filePath of errorContext.affectedFiles) {
        const content = fileContents.get(filePath);
        if (content) {
          const extension = filePath.split('.').pop() || '';
          sections.push(`### ${filePath}`);
          sections.push(`\`\`\`${extension}`);
          sections.push(content);
          sections.push("```\n");
        }
      }
    }

    if (errorContext.recentLogs.length > 0) {
      sections.push("## Recent Console Logs");
      sections.push("```");
      sections.push(errorContext.recentLogs.slice(-10).join("\n"));
      sections.push("```\n");
    }

    sections.push("## Task");
    sections.push(basePrompt);
    sections.push("\n## Instructions");
    sections.push("Fix the runtime errors above. Provide the corrected code for each affected file.");
    sections.push("Return the code in markdown code blocks with file paths as headers.");

    let prompt = sections.join("\n");

    if (modelName) {
      const profile = localModelOptimizerService.getModelProfile(modelName);
      if (profile.family === "qwen") {
        prompt += "\n\nIMPORTANT: Output only the corrected code files without explanations.";
      }
    }

    return prompt;
  }

  parsedErrorToRuntimeError(error: ParsedError, projectId: string): RuntimeError {
    return {
      id: `runtime_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      projectId,
      timestamp: Date.now(),
      source: 'build',
      type: this.mapErrorTypeToRuntimeType(error.type),
      message: error.message,
      stack: error.stack,
      file: error.file,
      line: error.line,
      column: error.column,
      severity: 'error',
      handled: false,
      fixAttempted: false
    };
  }

  private mapErrorTypeToRuntimeType(errorType: string): RuntimeError['type'] {
    const mapping: Record<string, RuntimeError['type']> = {
      'syntax': 'syntax_error',
      'reference': 'reference_error',
      'type': 'type_error',
      'import': 'import_error',
      'runtime': 'unknown'
    };
    return mapping[errorType] || 'unknown';
  }

  async runEnhancedAutoFix(
    projectId: string,
    options: {
      maxIterations?: number;
      modelName?: string;
      onProgress?: (status: string, iteration: number) => void;
    } = {}
  ): Promise<AutoFixSession> {
    const { maxIterations = 5, modelName, onProgress } = options;

    runtimeFeedbackService.startSession(projectId);

    try {
      const session = await this.startAutoFixSession(projectId, { maxIterations });

      while (
        session.currentIteration < session.maxIterations &&
        session.unresolvedErrors.length > 0 &&
        session.status !== "failed"
      ) {
        session.currentIteration++;
        session.status = "analyzing";

        onProgress?.("Analyzing errors...", session.currentIteration);

        const errorContext = await this.collectRuntimeErrors(projectId);

        if (errorContext.errors.length === 0 && session.unresolvedErrors.length === 0) {
          session.status = "completed";
          break;
        }

        session.status = "fixing";
        onProgress?.("Generating fixes...", session.currentIteration);

        const fileContents = new Map<string, string>();
        for (const filePath of errorContext.affectedFiles) {
          const content = await this.readFileContent(projectId, filePath);
          if (content) {
            fileContents.set(filePath, content);
          }
        }

        const basePrompt = "Fix all the errors listed above.";
        const enhancedPrompt = this.buildRuntimeErrorPrompt(
          basePrompt,
          errorContext,
          fileContents,
          modelName
        );

        if (this.llmFixFunction) {
          try {
            const fixResponse = await this.llmFixFunction(enhancedPrompt, {
              projectId,
              errors: errorContext.errors,
              iteration: session.currentIteration
            });

            const patches = this.parseCodePatches(fixResponse);

            for (const patch of patches) {
              const success = await this.applyCodePatch(projectId, patch);
              if (success) {
                session.fixAttempts.push({
                  id: this.generateId(),
                  iteration: session.currentIteration,
                  error: {
                    type: 'runtime',
                    message: `Fix for ${patch.file}`,
                    file: patch.file
                  } as ParsedError,
                  fix: patch.description,
                  patch,
                  success: true,
                  runResult: { success: true, errors: [], warnings: [], exitCode: 0, stdout: '', stderr: '', executionTimeMs: 0 },
                  timestamp: Date.now()
                });
              }
            }
          } catch (e: unknown) {
            this.logError("LLM fix generation failed", { error: getErrorMessage(e), iteration: session.currentIteration });
          }
        }

        session.status = "validating";
        onProgress?.("Validating fixes...", session.currentIteration);

        await new Promise(resolve => setTimeout(resolve, 1000));
        const newErrors = await this.collectRuntimeErrors(projectId);

        const resolvedCount = errorContext.errors.length - newErrors.errors.length;
        if (resolvedCount > 0) {
          this.log("Errors resolved in iteration", {
            iteration: session.currentIteration,
            resolvedCount
          });
        }

        if (newErrors.errors.length === 0) {
          session.status = "completed";
          break;
        }
      }

      if (session.currentIteration >= session.maxIterations && session.unresolvedErrors.length > 0) {
        session.status = "max_iterations_reached";
      }

      session.completedAt = Date.now();
      session.totalTimeMs = session.completedAt - session.startedAt;

      return session;
    } finally {
      runtimeFeedbackService.stopSession(projectId);
    }
  }

  private parseCodePatches(response: string): CodePatch[] {
    const patches: CodePatch[] = [];

    const fileBlockRegex = /###?\s*([^\n`]+?)\s*\n```(?:\w+)?\n([\s\S]*?)```/g;
    let match;

    while ((match = fileBlockRegex.exec(response)) !== null) {
      const filePath = match[1].trim();
      const code = match[2];

      if (filePath && code && (filePath.includes('.') || filePath.includes('/'))) {
        patches.push({
          file: filePath,
          oldContent: '',
          newContent: code,
          description: `LLM-generated fix for ${filePath}`
        });
      }
    }

    return patches;
  }

  formatErrorsForLLM(errors: ParsedError[], maxTokens: number = 2000): string {
    const formatted: string[] = [];
    let tokenCount = 0;
    const tokensPerError = 100;

    for (const error of errors) {
      if (tokenCount + tokensPerError > maxTokens) break;

      const entry = [
        `[${error.type.toUpperCase()}] ${error.message}`,
        error.file ? `  File: ${error.file}${error.line ? `:${error.line}` : ''}` : null,
        error.suggestion ? `  Suggestion: ${error.suggestion}` : null
      ].filter(Boolean).join('\n');

      formatted.push(entry);
      tokenCount += tokensPerError;
    }

    return formatted.join('\n\n');
  }

  // ============================================================================
  // STATIC STRATEGY — Configuration
  // ============================================================================

  configure(config: Partial<FixConfig>): void {
    this.defaultConfig = { ...this.defaultConfig, ...config };
    this.log("Static autofix configured", { config: this.defaultConfig });
  }

  getConfig(): FixConfig {
    return { ...this.defaultConfig };
  }

  // ============================================================================
  // STATIC STRATEGY — Pre-Generation Enhancement
  // ============================================================================

  enhancePreGeneration(
    prompt: string,
    modelName?: string,
    taskType: string = "build",
    fileTypes: string[] = []
  ): PreGenerationEnhancement {
    const preventionRules: string[] = [];
    const modelSpecificWarnings: string[] = [];
    const injectedExamples: string[] = [];

    const modelFamily = this.detectModelFamily(modelName);

    const preventionPrompt = errorLearningService.getPreventionPrompt(modelFamily);
    if (preventionPrompt && preventionPrompt.length > 20) {
      preventionRules.push(preventionPrompt);
    }

    const insights = errorLearningService.getInsights();
    for (const insight of insights) {
      if (modelFamily && insight.modelSpecificIssues.has(modelFamily)) {
        const issues = insight.modelSpecificIssues.get(modelFamily)!;
        for (const issue of issues) {
          modelSpecificWarnings.push(`[${insight.category}] Watch for: ${issue}`);
        }
      }
    }

    const fileTypeRules = this.getFileTypePreventionRules(fileTypes);
    preventionRules.push(...fileTypeRules);

    const taskTypeRules = this.getTaskTypeRules(taskType);
    preventionRules.push(...taskTypeRules);

    const recentFailures = this.getRecentFailurePatterns();
    if (recentFailures.length > 0) {
      preventionRules.push(
        "\n## Recent Error Patterns (CRITICAL - avoid these)\n" +
        recentFailures.map(f => `- ${f}`).join("\n")
      );
    }

    const fixExamples = this.getFixExamplesForContext(taskType, fileTypes);
    injectedExamples.push(...fixExamples);

    let enhancedPrompt = prompt;

    if (preventionRules.length > 0) {
      enhancedPrompt = preventionRules.join("\n") + "\n\n" + enhancedPrompt;
    }

    if (modelSpecificWarnings.length > 0) {
      enhancedPrompt +=
        "\n\n## Model-Specific Warnings\n" +
        modelSpecificWarnings.map(w => `- ${w}`).join("\n");
    }

    if (injectedExamples.length > 0) {
      enhancedPrompt +=
        "\n\n## Correct Patterns (follow these)\n" +
        injectedExamples.join("\n\n");
    }

    const totalInjectedTokens = Math.ceil(
      (enhancedPrompt.length - prompt.length) / 3.5
    );

    this.log("Pre-generation enhancement applied", {
      preventionRules: preventionRules.length,
      modelWarnings: modelSpecificWarnings.length,
      examples: injectedExamples.length,
      injectedTokens: totalInjectedTokens,
      modelFamily,
    });

    return {
      enhancedPrompt,
      preventionRules,
      modelSpecificWarnings,
      injectedExamples,
      totalInjectedTokens,
    };
  }

  // ============================================================================
  // STATIC STRATEGY — Validate & Fix
  // ============================================================================

  validateAndFix(
    code: string,
    filePath?: string,
    modelUsed?: string,
    config?: Partial<FixConfig>
  ): StaticFixResult {
    const startTime = Date.now();
    const cfg = { ...this.defaultConfig, ...config };
    const sessionId = `fix_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const attempts: StaticFixAttempt[] = [];
    let currentCode = code;
    let totalErrorsFound = 0;
    let totalWarningsFound = 0;

    const initialValidation = liveSyntaxValidatorService.validateStreaming(currentCode);
    totalErrorsFound = initialValidation.errors.length;
    totalWarningsFound = initialValidation.warnings.length;

    if (initialValidation.isValid && !cfg.autoFormat) {
      const result: StaticFixResult = {
        originalCode: code,
        finalCode: currentCode,
        wasFixed: false,
        totalAttempts: 0,
        attempts: [],
        errorsFound: 0,
        errorsFixed: 0,
        warningsFound: totalWarningsFound,
        modelUsed,
        filePath,
        durationMs: Date.now() - startTime,
      };

      this.recordStaticSession(sessionId, result, cfg);
      return result;
    }

    for (let attempt = 0; attempt < cfg.maxRetries; attempt++) {
      const validation = liveSyntaxValidatorService.validateStreaming(currentCode);

      if (validation.isValid && (!cfg.strictMode || validation.warnings.length === 0)) {
        break;
      }

      const errors = validation.errors.map(e => ({
        line: e.line,
        message: e.message,
        severity: e.severity,
      }));

      const strategy = this.selectStaticStrategy(errors, attempt, cfg.fixStrategies);
      const fixPrompt = this.buildFixPrompt(currentCode, errors, strategy, modelUsed);
      const attemptStart = Date.now();

      const fixedCode = this.applyLocalFix(currentCode, errors, strategy);

      const fixAttempt: StaticFixAttempt = {
        attemptNumber: attempt + 1,
        errors,
        fixPrompt,
        fixedCode,
        success: false,
        durationMs: Date.now() - attemptStart,
        strategy,
      };

      if (fixedCode) {
        const revalidation = liveSyntaxValidatorService.validateStreaming(fixedCode);
        if (revalidation.errors.length < validation.errors.length) {
          currentCode = fixedCode;
          fixAttempt.success = true;

          if (cfg.enableLearning) {
            for (const error of validation.errors) {
              const autoFix = errorLearningService.getAutoFix(error.message);
              errorLearningService.recordError({
                errorMessage: error.message,
                code,
                filePath,
                wasFixed: true,
                fixApplied: autoFix || strategy,
                modelUsed,
              });
              this.trackCategoryFix(this.categorizeError(error.message), true);
            }
          }
        } else {
          if (cfg.enableLearning) {
            for (const error of validation.errors) {
              errorLearningService.recordError({
                errorMessage: error.message,
                code,
                filePath,
                wasFixed: false,
                modelUsed,
              });
              this.trackCategoryFix(this.categorizeError(error.message), false);
            }
          }
        }
      }

      attempts.push(fixAttempt);
    }

    if (cfg.autoFormat) {
      const formatResult = codeStyleEnforcerService.formatCode(currentCode);
      if (formatResult.changed) {
        currentCode = formatResult.formatted;
      }
    }

    const finalValidation = liveSyntaxValidatorService.validateStreaming(currentCode);
    const errorsFixed = totalErrorsFound - finalValidation.errors.length;

    const result: StaticFixResult = {
      originalCode: code,
      finalCode: currentCode,
      wasFixed: currentCode !== code,
      totalAttempts: attempts.length,
      attempts,
      errorsFound: totalErrorsFound,
      errorsFixed: Math.max(0, errorsFixed),
      warningsFound: totalWarningsFound,
      modelUsed,
      filePath,
      durationMs: Date.now() - startTime,
    };

    this.recordStaticSession(sessionId, result, cfg);

    this.log("Static auto-fix completed", {
      sessionId,
      errorsFound: totalErrorsFound,
      errorsFixed: result.errorsFixed,
      attempts: attempts.length,
      wasFixed: result.wasFixed,
      durationMs: result.durationMs,
    });

    return result;
  }

  // ============================================================================
  // STATIC STRATEGY — Fix Prompt Builder
  // ============================================================================

  buildFixPrompt(
    code: string,
    errors: Array<{ line: number; message: string; severity: string }>,
    strategy: StaticFixStrategy,
    modelUsed?: string
  ): string {
    let prompt = "## Code Fix Request\n\n";

    prompt += `### Strategy: ${strategy}\n\n`;

    prompt += "### Errors to Fix:\n";
    for (const error of errors) {
      prompt += `- Line ${error.line}: ${error.message} (${error.severity})\n`;

      const autoFix = errorLearningService.getAutoFix(error.message);
      if (autoFix) {
        prompt += `  Known fix: ${autoFix}\n`;
      }
    }

    prompt += "\n### Code with Errors:\n```\n";

    const lines = code.split("\n");
    const errorLines = new Set(errors.map(e => e.line));
    for (let i = 0; i < lines.length; i++) {
      const lineNum = i + 1;
      const marker = errorLines.has(lineNum) ? ">>> " : "    ";
      prompt += `${marker}${lineNum.toString().padStart(4)}: ${lines[i]}\n`;
    }
    prompt += "```\n\n";

    switch (strategy) {
      case "syntax-targeted":
        prompt += "### Instructions:\nFix ONLY the syntax errors listed above. Do not change logic or add features. Return the complete corrected code.\n";
        break;
      case "error-pattern-match":
        prompt += "### Instructions:\nThese errors match known patterns. Apply the known fixes listed above. Return the complete corrected code.\n";
        break;
      case "full-rewrite-section":
        prompt += "### Instructions:\nThe errors are structural. Rewrite the problematic sections while preserving the overall logic and functionality. Return the complete corrected code.\n";
        break;
      case "style-enforcement":
        prompt += "### Instructions:\nFix style and formatting issues. Ensure consistent indentation, proper spacing, and clean code. Return the complete corrected code.\n";
        break;
      case "import-resolution":
        prompt += "### Instructions:\nFix import/export issues. Ensure all imports are correctly specified with proper module paths and export names. Return the complete corrected code.\n";
        break;
    }

    const modelFamily = this.detectModelFamily(modelUsed);
    if (modelFamily) {
      const modelWarnings = this.getModelSpecificFixGuidance(modelFamily);
      if (modelWarnings) {
        prompt += `\n### Model Guidance (${modelFamily}):\n${modelWarnings}\n`;
      }
    }

    return prompt;
  }

  // ============================================================================
  // STATIC STRATEGY — History & Statistics
  // ============================================================================

  getFixHistory(limit: number = 50): FixHistoryEntry[] {
    return this.fixHistory.slice(-limit);
  }

  getStatistics(): FixStatistics {
    const history = this.fixHistory;

    if (history.length === 0) {
      return {
        totalSessions: 0,
        totalErrors: 0,
        totalFixed: 0,
        fixRate: 0,
        averageAttempts: 0,
        averageDurationMs: 0,
        strategyEffectiveness: this.emptyStrategyStats(),
        modelFixRates: {},
        topErrorCategories: this.getTopErrorCategories(),
        recentTrend: { improving: false, recentFixRate: 0, overallFixRate: 0 },
      };
    }

    const totalErrors = history.reduce((s, h) => s + h.errorsFound, 0);
    const totalFixed = history.reduce((s, h) => s + h.errorsFixed, 0);
    const totalAttempts = history.reduce((s, h) => s + h.attempts, 0);

    const strategyEffectiveness = this.calculateStrategyEffectiveness(history);
    const modelFixRates = this.calculateModelFixRates(history);

    const recentCount = Math.min(20, history.length);
    const recentHistory = history.slice(-recentCount);
    const recentErrors = recentHistory.reduce((s, h) => s + h.errorsFound, 0);
    const recentFixed = recentHistory.reduce((s, h) => s + h.errorsFixed, 0);
    const recentFixRate = recentErrors > 0 ? recentFixed / recentErrors : 0;
    const overallFixRate = totalErrors > 0 ? totalFixed / totalErrors : 0;

    return {
      totalSessions: history.length,
      totalErrors,
      totalFixed,
      fixRate: overallFixRate,
      averageAttempts: history.length > 0 ? totalAttempts / history.length : 0,
      averageDurationMs: 0,
      strategyEffectiveness,
      modelFixRates,
      topErrorCategories: this.getTopErrorCategories(),
      recentTrend: {
        improving: recentFixRate > overallFixRate,
        recentFixRate,
        overallFixRate,
      },
    };
  }

  clearHistory(): void {
    this.fixHistory = [];
    this.staticSessions.clear();
    this.categoryFixTracking.clear();
    this.log("Static auto-fix history cleared");
  }

  // ============================================================================
  // STATIC STRATEGY — Internal Helpers
  // ============================================================================

  private selectStaticStrategy(
    errors: Array<{ line: number; message: string; severity: string }>,
    attemptNumber: number,
    allowedStrategies: StaticFixStrategy[]
  ): StaticFixStrategy {
    if (attemptNumber >= 2 && allowedStrategies.includes("full-rewrite-section")) {
      return "full-rewrite-section";
    }

    const hasImportErrors = errors.some(e =>
      /import|module|export/i.test(e.message)
    );
    if (hasImportErrors && allowedStrategies.includes("import-resolution")) {
      return "import-resolution";
    }

    const hasPatternMatch = errors.some(e => {
      const autoFix = errorLearningService.getAutoFix(e.message);
      return autoFix !== null;
    });
    if (hasPatternMatch && allowedStrategies.includes("error-pattern-match")) {
      return "error-pattern-match";
    }

    const hasSyntaxErrors = errors.some(e =>
      /bracket|brace|parenthesis|semicolon|unexpected token/i.test(e.message)
    );
    if (hasSyntaxErrors && allowedStrategies.includes("syntax-targeted")) {
      return "syntax-targeted";
    }

    if (allowedStrategies.includes("style-enforcement")) {
      return "style-enforcement";
    }

    return allowedStrategies[0] || "syntax-targeted";
  }

  private applyLocalFix(
    code: string,
    errors: Array<{ line: number; message: string; severity: string }>,
    strategy: StaticFixStrategy
  ): string | null {
    let fixedCode = code;
    let anyFixApplied = false;

    for (const error of errors) {
      const fix = this.tryLocalFixForError(fixedCode, error, strategy);
      if (fix) {
        fixedCode = fix;
        anyFixApplied = true;
      }
    }

    return anyFixApplied ? fixedCode : null;
  }

  private tryLocalFixForError(
    code: string,
    error: { line: number; message: string; severity: string },
    strategy: StaticFixStrategy
  ): string | null {
    const lines = code.split("\n");
    const lineIdx = error.line - 1;
    if (lineIdx < 0 || lineIdx >= lines.length) return null;

    if (/Unmatched closing parenthesis/i.test(error.message)) {
      return this.fixUnmatchedClosing(lines, lineIdx, ")");
    }
    if (/Unmatched closing bracket/i.test(error.message)) {
      return this.fixUnmatchedClosing(lines, lineIdx, "]");
    }
    if (/Unmatched closing brace/i.test(error.message)) {
      return this.fixUnmatchedClosing(lines, lineIdx, "}");
    }

    if (/Unterminated string literal/i.test(error.message)) {
      const line = lines[lineIdx];
      const quoteMatch = error.message.match(/started with (['"``])/);
      if (quoteMatch) {
        lines[lineIdx] = line + quoteMatch[1];
        return lines.join("\n");
      }
    }

    if (/Invalid equality operator \(====\)/i.test(error.message)) {
      lines[lineIdx] = lines[lineIdx].replace(/====/g, "===");
      return lines.join("\n");
    }

    if (/Missing semicolon/i.test(error.message)) {
      const trimmed = lines[lineIdx].trimEnd();
      if (!trimmed.endsWith(";") && !trimmed.endsWith("{") && !trimmed.endsWith("}") && !trimmed.endsWith(",")) {
        lines[lineIdx] = trimmed + ";";
        return lines.join("\n");
      }
    }

    if (strategy === "import-resolution" && /Cannot find module|Cannot find name/i.test(error.message)) {
      const nameMatch = error.message.match(/Cannot find name '(\w+)'/);
      if (nameMatch) {
        const missingName = nameMatch[1];
        const commonImports: Record<string, string> = {
          useState: 'import { useState } from "react";',
          useEffect: 'import { useEffect } from "react";',
          useCallback: 'import { useCallback } from "react";',
          useMemo: 'import { useMemo } from "react";',
          useRef: 'import { useRef } from "react";',
          useContext: 'import { useContext } from "react";',
          useReducer: 'import { useReducer } from "react";',
        };

        if (commonImports[missingName]) {
          const importLine = commonImports[missingName];
          if (!code.includes(importLine)) {
            return importLine + "\n" + code;
          }
        }
      }
    }

    return null;
  }

  private fixUnmatchedClosing(lines: string[], lineIdx: number, closingChar: string): string | null {
    const openers: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
    const opener = openers[closingChar];
    if (!opener) return null;

    for (let i = lineIdx; i >= 0; i--) {
      const line = lines[i];
      let openCount = 0;
      let closeCount = 0;
      for (const c of line) {
        if (c === opener) openCount++;
        if (c === closingChar) closeCount++;
      }
      if (closeCount > openCount) {
        const lastIdx = lines[i].lastIndexOf(closingChar);
        lines[i] = lines[i].slice(0, lastIdx) + lines[i].slice(lastIdx + 1);
        return lines.join("\n");
      }
    }

    return null;
  }

  private recordStaticSession(sessionId: string, result: StaticFixResult, config: FixConfig): void {
    const strategies = result.attempts.map(a => a.strategy);
    const errorCategories = this.extractErrorCategories(result);

    const entry: FixHistoryEntry = {
      sessionId,
      timestamp: new Date(),
      filePath: result.filePath,
      modelUsed: result.modelUsed,
      errorsFound: result.errorsFound,
      errorsFixed: result.errorsFixed,
      attempts: result.totalAttempts,
      success: result.errorsFound > 0 && result.errorsFixed === result.errorsFound,
      strategies: Array.from(new Set(strategies)),
      errorCategories: Array.from(new Set(errorCategories)),
    };

    this.fixHistory.push(entry);

    if (this.fixHistory.length > this.maxHistorySize) {
      this.fixHistory.shift();
    }

    const session: StaticFixSession = {
      id: sessionId,
      startedAt: new Date(Date.now() - result.durationMs),
      completedAt: new Date(),
      result,
      config,
    };
    this.staticSessions.set(sessionId, session);

    if (this.staticSessions.size > 100) {
      const oldest = Array.from(this.staticSessions.keys())[0];
      this.staticSessions.delete(oldest);
    }
  }

  private extractErrorCategories(result: StaticFixResult): string[] {
    const categories: string[] = [];
    for (const attempt of result.attempts) {
      for (const error of attempt.errors) {
        categories.push(this.categorizeError(error.message));
      }
    }
    return categories;
  }

  private categorizeError(message: string): string {
    const lower = message.toLowerCase();
    if (lower.includes("bracket") || lower.includes("brace") || lower.includes("parenthesis")) return "brackets";
    if (lower.includes("import") || lower.includes("module") || lower.includes("export")) return "imports";
    if (lower.includes("type") || lower.includes("assignable")) return "types";
    if (lower.includes("semicolon")) return "semicolons";
    if (lower.includes("string") || lower.includes("unterminated")) return "strings";
    if (lower.includes("jsx") || lower.includes("react")) return "jsx";
    if (lower.includes("async") || lower.includes("await")) return "async";
    if (lower.includes("undefined") || lower.includes("null")) return "nullability";
    return "other";
  }

  private trackCategoryFix(category: string, fixed: boolean): void {
    const existing = this.categoryFixTracking.get(category) || { found: 0, fixed: 0 };
    existing.found++;
    if (fixed) existing.fixed++;
    this.categoryFixTracking.set(category, existing);
  }

  private getTopErrorCategories(): Array<{ category: string; count: number; fixRate: number }> {
    return Array.from(this.categoryFixTracking.entries())
      .map(([category, stats]) => ({
        category,
        count: stats.found,
        fixRate: stats.found > 0 ? stats.fixed / stats.found : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }

  private getRecentFailurePatterns(): string[] {
    const recentFails = this.fixHistory
      .filter(h => !h.success && h.errorsFound > 0)
      .slice(-10);

    const patterns: string[] = [];
    const seen = new Set<string>();

    for (const fail of recentFails) {
      for (const cat of fail.errorCategories) {
        if (!seen.has(cat)) {
          seen.add(cat);
          patterns.push(`Recurring ${cat} errors detected — double-check ${cat} carefully`);
        }
      }
    }

    return patterns;
  }

  private getFixExamplesForContext(taskType: string, fileTypes: string[]): string[] {
    const examples: string[] = [];

    if (fileTypes.some(f => f.includes("tsx") || f.includes("jsx"))) {
      examples.push(
        "// Correct JSX pattern: always wrap multiple elements\nreturn (\n  <>\n    <Header />\n    <Main />\n  </>\n);"
      );
    }

    if (taskType === "build" || taskType === "refine") {
      examples.push(
        "// Correct import pattern:\nimport { useState, useEffect } from \"react\";\nimport type { FC } from \"react\";"
      );
    }

    return examples;
  }

  private getFileTypePreventionRules(fileTypes: string[]): string[] {
    const rules: string[] = [];

    for (const ft of fileTypes) {
      if (ft.endsWith(".tsx") || ft.endsWith(".jsx")) {
        rules.push("- JSX files: Always return a single root element. Use fragments (<>...</>) when needed.");
        rules.push("- JSX files: Add unique 'key' props when mapping arrays to elements.");
      }
      if (ft.endsWith(".ts") || ft.endsWith(".tsx")) {
        rules.push("- TypeScript files: Avoid using 'any' type. Use explicit types or 'unknown' with type guards.");
        rules.push("- TypeScript files: Handle nullable values with optional chaining (?.) or null checks.");
      }
    }

    return Array.from(new Set(rules));
  }

  private getTaskTypeRules(taskType: string): string[] {
    switch (taskType) {
      case "build":
        return [
          "- Building new code: Ensure all imports are included at the top.",
          "- Building new code: Export the main component/function as default.",
          "- Building new code: Include proper TypeScript types for all props and state.",
        ];
      case "refine":
        return [
          "- Refining code: Preserve existing exports and interfaces.",
          "- Refining code: Do not remove existing imports unless confirmed unused.",
        ];
      case "plan":
        return [];
      case "review":
        return [];
      default:
        return [];
    }
  }

  private detectModelFamily(modelName?: string): string | undefined {
    if (!modelName) return undefined;
    const lower = modelName.toLowerCase();
    if (lower.includes("qwen")) return "qwen";
    if (lower.includes("ministral") || lower.includes("mistral")) return "ministral";
    if (lower.includes("deepseek")) return "deepseek";
    if (lower.includes("llama")) return "llama";
    if (lower.includes("codellama")) return "codellama";
    if (lower.includes("gpt")) return "gpt";
    if (lower.includes("claude")) return "claude";
    return undefined;
  }

  private getModelSpecificFixGuidance(modelFamily: string): string | null {
    const guidance: Record<string, string> = {
      qwen: "Qwen models: Be precise with TypeScript generics. Avoid nested ternaries. Use explicit return types.",
      ministral: "Ministral models: Keep functions short. Prefer explicit over implicit. Watch for missing 'async' keywords.",
      deepseek: "DeepSeek models: Double-check import paths. Ensure all variables are declared before use.",
      llama: "Llama models: Avoid complex type inference chains. Use simple, direct type annotations.",
      codellama: "CodeLlama models: Prefer functional patterns. Watch for scope issues in closures.",
    };
    return guidance[modelFamily] || null;
  }

  private calculateStrategyEffectiveness(
    history: FixHistoryEntry[]
  ): Record<StaticFixStrategy, { attempts: number; successes: number; rate: number }> {
    const stats = this.emptyStrategyStats();

    for (const entry of history) {
      for (const strategy of entry.strategies) {
        if (stats[strategy]) {
          stats[strategy].attempts++;
          if (entry.success) {
            stats[strategy].successes++;
          }
          stats[strategy].rate =
            stats[strategy].attempts > 0
              ? stats[strategy].successes / stats[strategy].attempts
              : 0;
        }
      }
    }

    return stats;
  }

  private calculateModelFixRates(
    history: FixHistoryEntry[]
  ): Record<string, { errors: number; fixed: number; rate: number }> {
    const rates: Record<string, { errors: number; fixed: number; rate: number }> = {};

    for (const entry of history) {
      const model = entry.modelUsed || "unknown";
      if (!rates[model]) {
        rates[model] = { errors: 0, fixed: 0, rate: 0 };
      }
      rates[model].errors += entry.errorsFound;
      rates[model].fixed += entry.errorsFixed;
      rates[model].rate =
        rates[model].errors > 0
          ? rates[model].fixed / rates[model].errors
          : 0;
    }

    return rates;
  }

  private emptyStrategyStats(): Record<StaticFixStrategy, { attempts: number; successes: number; rate: number }> {
    return {
      "syntax-targeted": { attempts: 0, successes: 0, rate: 0 },
      "error-pattern-match": { attempts: 0, successes: 0, rate: 0 },
      "full-rewrite-section": { attempts: 0, successes: 0, rate: 0 },
      "style-enforcement": { attempts: 0, successes: 0, rate: 0 },
      "import-resolution": { attempts: 0, successes: 0, rate: 0 },
    };
  }

  // ============================================================================
  // LIFECYCLE
  // ============================================================================

  destroy(): void {
    this.runtimeSessions.clear();
    this.runtimeStrategies = [];
    this.staticSessions.clear();
    this.categoryFixTracking.clear();
    this.fixHistory = [];
    this.log("UnifiedAutoFixService destroyed");
  }
}

export const unifiedAutoFixService = new UnifiedAutoFixService();
