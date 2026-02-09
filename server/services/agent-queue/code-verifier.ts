import { getErrorMessage } from "../../lib/errors";
import logger from "../../lib/logger";
import { BaseService } from "../../lib/base-service";
import path from "path";
import { WorkerPool } from "../worker-pool.service";

interface VerificationResult {
  passed: boolean;
  fileCount: number;
  errors: Array<{ file: string; line?: number; message: string }>;
  warnings: Array<{ file: string; message: string }>;
}

let workerPool: WorkerPool | null = null;
let workerPoolFailed = false;

function getWorkerPool(): WorkerPool | null {
  if (workerPoolFailed) return null;
  if (workerPool) return workerPool;

  try {
    const workerPath = path.resolve(__dirname, "../../workers/code-verifier.worker.ts");
    workerPool = new WorkerPool(workerPath, 2, "CodeVerifier");
    return workerPool;
  } catch (err) {
    logger.warn("[CodeVerifier] Failed to create worker pool, falling back to main thread", {}, err instanceof Error ? err : new Error(getErrorMessage(err)));
    workerPoolFailed = true;
    return null;
  }
}

export class CodeVerifier extends BaseService {
  constructor() {
    super("CodeVerifier");
  }

  destroy(): void {
    this.shutdown();
  }

  async verifyAsync(files: Array<{ path: string; content: string }>): Promise<VerificationResult> {
    const pool = getWorkerPool();
    if (pool) {
      try {
        return await pool.execute<VerificationResult>({ files });
      } catch (err) {
        this.logWarn("[CodeVerifier] Worker execution failed, falling back to main thread", { error: getErrorMessage(err) });
      }
    }
    return this.verify(files);
  }

  verify(files: Array<{ path: string; content: string }>): VerificationResult {
    const errors: Array<{ file: string; line?: number; message: string }> = [];
    const warnings: Array<{ file: string; message: string }> = [];

    for (const file of files) {
      if (file.path.endsWith('.ts') || file.path.endsWith('.tsx') || file.path.endsWith('.js') || file.path.endsWith('.jsx')) {
        this.checkJavaScript(file.path, file.content, errors, warnings);
      }
      if (file.path.endsWith('.json')) {
        this.checkJSON(file.path, file.content, errors);
      }
      if (!file.content.trim()) {
        warnings.push({ file: file.path, message: "File is empty" });
      }
    }

    return {
      passed: errors.length === 0,
      fileCount: files.length,
      errors,
      warnings,
    };
  }

  private checkJavaScript(
    path: string, content: string,
    errors: Array<{ file: string; line?: number; message: string }>,
    warnings: Array<{ file: string; message: string }>
  ): void {
    let braceCount = 0;
    let parenCount = 0;
    let bracketCount = 0;
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const stripped = line.replace(/"[^"]*"|'[^']*'|`[^`]*`/g, '""');
      for (const ch of stripped) {
        if (ch === '{') braceCount++;
        if (ch === '}') braceCount--;
        if (ch === '(') parenCount++;
        if (ch === ')') parenCount--;
        if (ch === '[') bracketCount++;
        if (ch === ']') bracketCount--;
      }
    }
    if (braceCount !== 0) errors.push({ file: path, message: `Unmatched braces (balance: ${braceCount})` });
    if (parenCount !== 0) errors.push({ file: path, message: `Unmatched parentheses (balance: ${parenCount})` });
    if (bracketCount !== 0) errors.push({ file: path, message: `Unmatched brackets (balance: ${bracketCount})` });

    const consoleLogCount = (content.match(/console\.log/g) || []).length;
    if (consoleLogCount > 3) {
      warnings.push({ file: path, message: `${consoleLogCount} console.log statements found` });
    }

    const todoCount = (content.match(/TODO|FIXME|HACK|XXX/gi) || []).length;
    if (todoCount > 0) {
      warnings.push({ file: path, message: `${todoCount} TODO/FIXME comments found` });
    }
  }

  private checkJSON(path: string, content: string, errors: Array<{ file: string; line?: number; message: string }>): void {
    try {
      JSON.parse(content);
    } catch (err) {
      errors.push({ file: path, message: `Invalid JSON: ${getErrorMessage(err)}` });
    }
  }

  shutdown(): void {
    if (workerPool) {
      workerPool.shutdown();
      workerPool = null;
    }
  }
}

export const codeVerifier = new CodeVerifier();
