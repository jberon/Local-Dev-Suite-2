import { BaseService } from "../lib/base-service";
import logger from "../lib/logger";
import { getErrorMessage } from "../lib/errors";
import { validateCodeSyntax, extractCodeFromLLMResponse, ERROR_FIX_SYSTEM_PROMPT } from "../routes/generation/shared";
import { codeVerifier } from "./agent-queue/code-verifier";
import { storage } from "../storage";
import { getActiveLLMClient, generateCompletion, LLM_DEFAULTS } from "../llm-client";
import { LLM } from "../lib/constants";

export interface VerifyStage {
  stage: "generating" | "validating" | "fixing" | "complete" | "failed";
  iteration: number;
  maxIterations: number;
  errors?: string[];
  message: string;
}

export interface VerifyResult {
  success: boolean;
  code: string;
  files?: Array<{ path: string; content: string }>;
  iterations: number;
  stages: VerifyStage[];
  finalErrors?: string[];
}

export interface SSEWriter {
  write(data: Record<string, unknown>): void;
  isConnected(): boolean;
  signal?: AbortSignal;
}

const MAX_ITERATIONS = 3;

class GenerateAndVerifyService extends BaseService {
  private static instance: GenerateAndVerifyService;

  constructor() {
    super("GenerateAndVerifyService");
  }

  static getInstance(): GenerateAndVerifyService {
    if (!GenerateAndVerifyService.instance) {
      GenerateAndVerifyService.instance = new GenerateAndVerifyService();
    }
    return GenerateAndVerifyService.instance;
  }

  destroy(): void {
    this.log("GenerateAndVerifyService destroyed");
  }

  async generateAndVerify(
    projectId: string,
    generatedCode: string,
    generatedFiles: Array<{ path: string; content: string }> | undefined,
    settings: any,
    sse?: SSEWriter
  ): Promise<VerifyResult> {
    const stages: VerifyStage[] = [];
    let currentCode = generatedCode;
    let currentFiles = generatedFiles;
    let bestCode = generatedCode;
    let bestErrorCount = Infinity;
    let bestFiles = generatedFiles;

    for (let iteration = 1; iteration <= MAX_ITERATIONS; iteration++) {
      if (sse && !sse.isConnected()) {
        this.log("SSE disconnected, aborting verify loop", { iteration });
        break;
      }

      const validatingStage: VerifyStage = {
        stage: "validating",
        iteration,
        maxIterations: MAX_ITERATIONS,
        message: `Validating generated code... (iteration ${iteration}/${MAX_ITERATIONS})`,
      };
      stages.push(validatingStage);
      sse?.write({ type: "verify-stage", ...validatingStage });

      const syntaxResult = validateCodeSyntax(currentCode, { requireRenderCall: true });
      const allErrors: string[] = [...syntaxResult.errors];

      if (currentFiles && currentFiles.length > 0) {
        const verifierResult = codeVerifier.verify(currentFiles);
        for (const err of verifierResult.errors) {
          allErrors.push(`${err.file}: ${err.message}`);
        }
      }

      const errorCount = allErrors.length;
      if (errorCount < bestErrorCount) {
        bestErrorCount = errorCount;
        bestCode = currentCode;
        bestFiles = currentFiles;
      }

      if (allErrors.length === 0) {
        const completeStage: VerifyStage = {
          stage: "complete",
          iteration,
          maxIterations: MAX_ITERATIONS,
          message: `Code validated successfully on iteration ${iteration}`,
        };
        stages.push(completeStage);
        sse?.write({ type: "verify-stage", ...completeStage });

        return {
          success: true,
          code: currentCode,
          files: currentFiles,
          iterations: iteration,
          stages,
        };
      }

      if (iteration >= MAX_ITERATIONS) {
        break;
      }

      const fixingStage: VerifyStage = {
        stage: "fixing",
        iteration,
        maxIterations: MAX_ITERATIONS,
        errors: allErrors,
        message: `Fixing ${allErrors.length} error(s)...`,
      };
      stages.push(fixingStage);
      sse?.write({ type: "verify-stage", ...fixingStage });

      try {
        const fixPrompt = this.buildFixPrompt(currentCode, allErrors);
        const { client: openai, isCloud } = getActiveLLMClient({
          endpoint: settings.endpoint || LLM.DEFAULT_ENDPOINT,
          model: settings.model,
          temperature: 0.2,
        });

        const fixedResponse = await generateCompletion(
          {
            endpoint: settings.endpoint || LLM.DEFAULT_ENDPOINT,
            model: settings.model,
            temperature: 0.2,
          },
          ERROR_FIX_SYSTEM_PROMPT,
          fixPrompt,
          LLM_DEFAULTS.maxTokens.quickApp
        );

        const extractedCode = extractCodeFromLLMResponse(fixedResponse);
        if (extractedCode && extractedCode.length > 50) {
          currentCode = extractedCode;
          if (currentFiles && currentFiles.length > 0) {
            const mainFile = currentFiles.find(
              (f) => f.path.includes("App.") || f.path.includes("index.") || f.path.includes("main.")
            );
            if (mainFile) {
              currentFiles = currentFiles.map((f) =>
                f.path === mainFile.path ? { ...f, content: extractedCode } : f
              );
            }
          }
        } else {
          this.logWarn("Fix attempt returned no usable code", { iteration });
        }
      } catch (fixError) {
        this.logError("Fix attempt failed", { iteration, error: getErrorMessage(fixError) });
      }
    }

    const failedStage: VerifyStage = {
      stage: "failed",
      iteration: MAX_ITERATIONS,
      maxIterations: MAX_ITERATIONS,
      errors: this.collectErrors(bestCode, bestFiles),
      message: `Could not fix all errors after ${MAX_ITERATIONS} iterations. Returning best version.`,
    };
    stages.push(failedStage);
    sse?.write({ type: "verify-stage", ...failedStage });

    return {
      success: false,
      code: bestCode,
      files: bestFiles,
      iterations: MAX_ITERATIONS,
      stages,
      finalErrors: this.collectErrors(bestCode, bestFiles),
    };
  }

  private buildFixPrompt(code: string, errors: string[]): string {
    const errorList = errors.map((e) => `- ${e}`).join("\n");
    return `The following code has errors that need to be fixed:

ERRORS:
${errorList}

CODE TO FIX:
${code}

Please provide the complete fixed code with all errors resolved.`;
  }

  private countErrors(code: string): number {
    const result = validateCodeSyntax(code, { requireRenderCall: true });
    return result.errors.length;
  }

  private collectErrors(
    code: string,
    files?: Array<{ path: string; content: string }>
  ): string[] {
    const syntaxResult = validateCodeSyntax(code, { requireRenderCall: true });
    const allErrors = [...syntaxResult.errors];
    if (files && files.length > 0) {
      const verifierResult = codeVerifier.verify(files);
      for (const err of verifierResult.errors) {
        allErrors.push(`${err.file}: ${err.message}`);
      }
    }
    return allErrors;
  }
}

export const generateAndVerifyService = GenerateAndVerifyService.getInstance();
