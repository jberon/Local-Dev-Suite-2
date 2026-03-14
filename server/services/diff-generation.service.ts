import logger from "../lib/logger";
import { BaseService } from "../lib/base-service";
import { z } from "zod";
import type { ChangeScope, CodeSection } from "./change-scope-analyzer.service";

const codeDiffSchema = z.object({
  type: z.enum(["add", "remove", "replace"]),
  location: z.string().min(1),
  filePath: z.string().optional(),
  originalCode: z.string().optional(),
  anchorCode: z.string().optional(),
  insertPosition: z.enum(["before", "after"]).optional(),
  newCode: z.string().optional(),
  explanation: z.string().min(1),
}).refine(
  (d) => {
    if (d.type === "remove") return !!d.originalCode;
    if (d.type === "replace") return !!d.originalCode && !!d.newCode;
    if (d.type === "add") return !!d.newCode && !!d.anchorCode;
    return false;
  },
  { message: "Diff missing required fields for its type" }
);

interface CodeDiff {
  type: "add" | "remove" | "replace";
  location: string;
  filePath?: string;
  originalCode?: string;
  anchorCode?: string;
  insertPosition?: "before" | "after";
  newCode: string;
  explanation: string;
}

interface DiffResult {
  diffs: CodeDiff[];
  appliedSuccessfully: boolean;
  resultCode: string;
  warnings: string[];
}

interface DiffAnalysis {
  shouldUseDiff: boolean;
  reason: string;
  estimatedChangePortion: number;
}

class DiffGenerationService extends BaseService {
  private static instance: DiffGenerationService;

  private constructor() {
    super("DiffGenerationService");
  }

  static getInstance(): DiffGenerationService {
    if (!DiffGenerationService.instance) {
      DiffGenerationService.instance = new DiffGenerationService();
    }
    return DiffGenerationService.instance;
  }

  destroy(): void {
    this.log("Shutting down DiffGenerationService");
  }

  /**
   * Determine if a refinement request should use diff-based generation vs full regeneration
   */
  analyzeShouldUseDiff(userPrompt: string, existingCode: string): DiffAnalysis {
    const lowerPrompt = userPrompt.toLowerCase();
    const lowerCode = existingCode.toLowerCase();

    // Check if existing code is substantial
    if (existingCode.length <= 200) {
      return {
        shouldUseDiff: false,
        reason: "Existing code is too small for diff-based approach",
        estimatedChangePortion: 1.0,
      };
    }

    // Keywords that indicate full redesign/rewrite
    const redesignKeywords = ["redesign", "rewrite", "from scratch", "completely different", "start over"];
    const hasRedesignKeyword = redesignKeywords.some((keyword) => lowerPrompt.includes(keyword));

    if (hasRedesignKeyword) {
      return {
        shouldUseDiff: false,
        reason: `Request mentions '${redesignKeywords.find((kw) => lowerPrompt.includes(kw))}' - full regeneration recommended`,
        estimatedChangePortion: 1.0,
      };
    }

    // Keywords that indicate specific feature changes
    const refinementKeywords = ["add", "change", "modify", "update", "fix", "remove", "move", "rename", "style", "color"];
    const hasRefinementKeyword = refinementKeywords.some((keyword) => lowerPrompt.includes(keyword));

    if (!hasRefinementKeyword) {
      return {
        shouldUseDiff: false,
        reason: "Request doesn't clearly indicate specific feature changes",
        estimatedChangePortion: 1.0,
      };
    }

    // Estimate change portion based on keywords
    let estimatedChangePortion = 0.2;
    const changeKeywordCounts = refinementKeywords.filter((kw) => lowerPrompt.includes(kw)).length;
    const styleKeywords = ["style", "color", "design", "layout"];
    const hasStyleKeyword = styleKeywords.some((kw) => lowerPrompt.includes(kw));

    if (hasStyleKeyword) {
      estimatedChangePortion = 0.15;
    } else if (changeKeywordCounts >= 2) {
      estimatedChangePortion = 0.4;
    } else if (lowerPrompt.includes("remove") || lowerPrompt.includes("delete")) {
      estimatedChangePortion = 0.2;
    }

    return {
      shouldUseDiff: true,
      reason: `Suitable for diff-based approach (contains keywords: ${refinementKeywords
        .filter((kw) => lowerPrompt.includes(kw))
        .join(", ")})`,
      estimatedChangePortion: Math.min(0.6, Math.max(0.1, estimatedChangePortion)),
    };
  }

  /**
   * Generate a system prompt that instructs the LLM to output a JSON array of diffs
   */
  getDiffPrompt(userPrompt: string, existingCode: string): string {
    const exampleDiff: CodeDiff[] = [
      {
        type: "add",
        location: "after the useState declarations in App component",
        newCode: "const [isLoading, setIsLoading] = useState(false);",
        explanation: "Added loading state to track async operations",
      },
      {
        type: "replace",
        location: "in the handleSubmit function",
        originalCode: "console.log('Form submitted');",
        newCode: "setIsLoading(true);\ntry {\n  // submit logic\n} finally {\n  setIsLoading(false);\n}",
        explanation: "Wrapped submission in try/finally to manage loading state",
      },
    ];

    return `You are a precise code modification assistant. Your task is to generate targeted diffs for the user's requested changes to their existing code.

IMPORTANT RULES:
- Do NOT rewrite the entire code. Only output the specific changes needed.
- Focus on minimal, surgical changes that preserve working code.
- Each diff should be a discrete, reviewable change.
- Use fuzzy matching concepts - locate code by nearby context if exact match isn't obvious.

EXISTING CODE:
\`\`\`
${existingCode}
\`\`\`

USER REQUEST:
${userPrompt}

You MUST respond with a valid JSON array of diff objects. Each diff object has:
- type: "add" | "remove" | "replace"
- location: A clear description of where to find/apply this change (e.g., "inside App function", "after useState declarations")
- originalCode: (required for replace/remove) The exact or approximate code snippet to find
- newCode: (required for add/replace) The new code to add or replace with
- explanation: A brief explanation of why this change is needed

EXAMPLE RESPONSE FORMAT:
\`\`\`json
${JSON.stringify(exampleDiff, null, 2)}
\`\`\`

Now generate the minimal diffs needed to implement the user's request. Return ONLY the JSON array, no other text.`;
  }

  /**
   * Parse the LLM's JSON output into CodeDiff array
   */
  parseDiffs(llmOutput: string): CodeDiff[] | null {
    if (!llmOutput || llmOutput.trim().length === 0) {
      this.logWarn("parseDiffs: empty output");
      return null;
    }

    // Handle markdown code blocks
    let jsonContent = llmOutput;
    const jsonBlockMatch = llmOutput.match(/```json\s*([\s\S]*?)\s*```/);
    if (jsonBlockMatch) {
      jsonContent = jsonBlockMatch[1];
    } else {
      const codeBlockMatch = llmOutput.match(/```\s*([\s\S]*?)\s*```/);
      if (codeBlockMatch) {
        jsonContent = codeBlockMatch[1];
      }
    }

    // Try to find JSON array
    const jsonArrayMatch = jsonContent.match(/\[\s*\{[\s\S]*?\}\s*\]/);
    if (jsonArrayMatch) {
      jsonContent = jsonArrayMatch[0];
    }

    try {
      const parsed = JSON.parse(jsonContent);

      // Handle single diff object (wrap in array)
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && parsed.type) {
        return [parsed];
      }

      // Validate it's an array of diffs
      if (!Array.isArray(parsed)) {
        this.logWarn("parseDiffs: JSON is not an array", { type: typeof parsed });
        return null;
      }

      // Validate each diff has required fields
      const validDiffs: CodeDiff[] = [];
      for (const raw of parsed) {
        const result = codeDiffSchema.safeParse(raw);
        if (result.success) {
          validDiffs.push(result.data as CodeDiff);
        } else {
          const hasType = ["add", "remove", "replace"].includes(raw?.type);
          const hasLocation = typeof raw?.location === "string" && raw.location.length > 0;
          const hasExplanation = typeof raw?.explanation === "string" && raw.explanation.length > 0;
          const hasNewCode = raw?.type === "remove" || (typeof raw?.newCode === "string" && raw.newCode.length > 0);

          if (hasType && hasLocation && hasExplanation && hasNewCode) {
            validDiffs.push({
              type: raw.type,
              location: raw.location,
              filePath: raw.filePath,
              originalCode: raw.originalCode,
              anchorCode: raw.anchorCode || raw.originalCode,
              insertPosition: raw.insertPosition || "after",
              newCode: raw.newCode || "",
              explanation: raw.explanation,
            });
          } else {
            this.logWarn("parseDiffs: skipping invalid diff", { errors: result.error.issues.map((i: z.ZodIssue) => i.message) });
          }
        }
      }

      if (validDiffs.length === 0) {
        this.logWarn("parseDiffs: no valid diffs found");
        return null;
      }

      return validDiffs;
    } catch (error: any) {
      this.logError("parseDiffs: JSON parse error", {
        error: error.message,
        contentLength: jsonContent.length,
      });
      return null;
    }
  }

  /**
   * Find the index of a code snippet in the full code using fuzzy matching
   */
  findCodeLocation(code: string, searchTerm: string): number {
    // Try exact match first
    let index = code.indexOf(searchTerm);
    if (index !== -1) {
      return index;
    }

    // Try whitespace-normalized match
    const normalizedSearch = searchTerm
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .join(" ");

    const normalizedCode = code
      .split("\n")
      .map((line) => line.trim())
      .join(" ");

    index = normalizedCode.indexOf(normalizedSearch);
    if (index !== -1) {
      // Map back to original code
      let charCount = 0;
      let normCharCount = 0;
      for (let i = 0; i < code.length; i++) {
        if (code[i] !== "\n" && code[i] !== "\r") {
          if (normCharCount === index) {
            return i;
          }
          normCharCount++;
        }
        charCount++;
      }
      return index;
    }

    // Try substring match (first 50 chars and last 30 chars of search term)
    if (searchTerm.length > 80) {
      const prefix = searchTerm.substring(0, 50).trim();
      const suffix = searchTerm.substring(searchTerm.length - 30).trim();

      const prefixIndex = code.indexOf(prefix);
      if (prefixIndex !== -1) {
        const suffixIndex = code.indexOf(suffix, prefixIndex + prefix.length);
        if (suffixIndex !== -1) {
          return prefixIndex;
        }
      }
    }

    // Try partial match (first 30 chars)
    const partialSearch = searchTerm.substring(0, Math.min(30, searchTerm.length)).trim();
    return code.indexOf(partialSearch);
  }

  /**
   * Apply diffs to existing code
   */
  applyDiffs(existingCode: string, diffs: CodeDiff[]): DiffResult {
    let resultCode = existingCode;
    const warnings: string[] = [];

    for (const diff of diffs) {
      try {
        switch (diff.type) {
          case "add": {
            const anchor = diff.anchorCode || diff.location;
            const anchorIndex = this.findCodeLocation(resultCode, anchor);
            if (anchorIndex === -1) {
              warnings.push(`Could not find anchor code for add operation: "${anchor.substring(0, 50)}..."`);
              break;
            }

            if (diff.insertPosition === "before") {
              const lineStartIndex = resultCode.lastIndexOf("\n", anchorIndex - 1);
              const insertAt = lineStartIndex === -1 ? 0 : lineStartIndex + 1;
              resultCode = resultCode.slice(0, insertAt) + diff.newCode + "\n" + resultCode.slice(insertAt);
            } else {
              const anchorEnd = anchorIndex + anchor.length;
              const lineEndIndex = resultCode.indexOf("\n", anchorEnd);
              const insertAt = lineEndIndex === -1 ? resultCode.length : lineEndIndex + 1;
              resultCode = resultCode.slice(0, insertAt) + diff.newCode + "\n" + resultCode.slice(insertAt);
            }
            this.log(`Applied add diff: ${diff.explanation}`);
            break;
          }

          case "remove": {
            if (!diff.originalCode) {
              warnings.push("Remove diff missing originalCode");
              break;
            }

            const removeIndex = this.findCodeLocation(resultCode, diff.originalCode);
            if (removeIndex === -1) {
              warnings.push(`Could not find code to remove: "${diff.originalCode.substring(0, 50)}..."`);
              break;
            }

            // Remove the code and trailing whitespace on the line
            resultCode = resultCode.slice(0, removeIndex) + resultCode.slice(removeIndex + diff.originalCode.length);

            // Clean up any resulting double newlines
            resultCode = resultCode.replace(/\n\n\n+/g, "\n\n");
            this.log(`Applied remove diff: ${diff.explanation}`);
            break;
          }

          case "replace": {
            if (!diff.originalCode) {
              warnings.push("Replace diff missing originalCode");
              break;
            }

            const replaceIndex = this.findCodeLocation(resultCode, diff.originalCode);
            if (replaceIndex === -1) {
              warnings.push(`Could not find code to replace: "${diff.originalCode.substring(0, 50)}..."`);
              break;
            }

            resultCode =
              resultCode.slice(0, replaceIndex) +
              diff.newCode +
              resultCode.slice(replaceIndex + diff.originalCode.length);

            this.log(`Applied replace diff: ${diff.explanation}`);
            break;
          }
        }
      } catch (error: any) {
        warnings.push(`Error applying ${diff.type} diff: ${error.message}`);
        this.logError(`Failed to apply diff`, {
          type: diff.type,
          error: error.message,
        });
      }
    }

    // Check if at least one diff was successfully applied
    const appliedSuccessfully = diffs.length > 0 && warnings.length < diffs.length;

    return {
      diffs,
      appliedSuccessfully,
      resultCode,
      warnings,
    };
  }

  /**
   * Main entry point: parse diffs from LLM output and apply them
   */
  generateDiff(userPrompt: string, existingCode: string, llmOutput: string): DiffResult | null {
    const diffs = this.parseDiffs(llmOutput);

    if (!diffs || diffs.length === 0) {
      this.logWarn("generateDiff: failed to parse diffs from LLM output");
      return null;
    }

    this.log(`Parsed ${diffs.length} diffs from LLM output`);

    const result = this.applyDiffs(existingCode, diffs);

    if (result.warnings.length > 0) {
      this.logWarn("generateDiff: some diffs could not be applied", {
        warningCount: result.warnings.length,
        totalDiffs: diffs.length,
      });
    }

    return result;
  }

  buildTargetedPatchPrompt(
    userPrompt: string,
    scope: ChangeScope
  ): string {
    const fileSections: string[] = [];

    for (const file of scope.affectedFiles) {
      const parts: string[] = [];
      parts.push(`### File: ${file.path}`);

      if (file.contextSections.length > 0) {
        parts.push("\nCONTEXT (read-only, do not modify):");
        for (const sec of file.contextSections) {
          parts.push(`// ${sec.type}: ${sec.name}`);
          parts.push(sec.code);
        }
      }

      parts.push("\nSECTIONS TO MODIFY:");
      for (const sec of file.affectedSections) {
        parts.push(`// ${sec.type}: ${sec.name} (lines ${sec.startLine + 1}-${sec.endLine + 1})`);
        parts.push(sec.code);
      }

      fileSections.push(parts.join("\n"));
    }

    const isMultiFile = scope.affectedFiles.length > 1;

    return `You are a precise code editor. Make ONLY the specific changes requested. Do NOT rewrite unrelated code.

USER REQUEST: ${userPrompt}

AFFECTED CODE:
${fileSections.join("\n\n")}

INSTRUCTIONS:
1. Output ONLY a JSON array of diff operations.
2. Each operation targets a specific section shown above.
3. Use "replace" to change existing code, "add" to insert new code, "remove" to delete code.
4. For "replace" and "remove": "originalCode" must contain the EXACT code snippet to find (copy verbatim from above).
5. For "add": "anchorCode" must contain an EXACT code snippet near where the new code should go, and "insertPosition" must be "before" or "after".
${isMultiFile ? '6. REQUIRED: Every diff MUST include "filePath" matching one of the file paths shown above.\n' : ""}7. Make the minimum changes needed to fulfill the request.
8. Preserve all surrounding code, imports, and logic not related to the change.

RESPONSE FORMAT:
\`\`\`json
[
  {
    "type": "replace",${isMultiFile ? '\n    "filePath": "path/to/file.tsx",' : ""}
    "location": "in ComponentName function",
    "originalCode": "exact code to find (copied verbatim)",
    "newCode": "replacement code",
    "explanation": "what was changed and why"
  },
  {
    "type": "add",${isMultiFile ? '\n    "filePath": "path/to/file.tsx",' : ""}
    "location": "after imports",
    "anchorCode": "exact code line to anchor near",
    "insertPosition": "after",
    "newCode": "new code to insert",
    "explanation": "what was added and why"
  }
]
\`\`\`

Return ONLY the JSON array.`;
  }

  applyTargetedPatch(
    scope: ChangeScope,
    llmOutput: string
  ): TargetedPatchResult | null {
    const diffs = this.parseDiffs(llmOutput);
    if (!diffs || diffs.length === 0) {
      this.logWarn("applyTargetedPatch: no diffs parsed");
      return null;
    }

    this.log(`Applying ${diffs.length} targeted patches`);

    const fileResults: TargetedPatchResult["fileChanges"] = [];

    let totalApplied = 0;
    for (const file of scope.affectedFiles) {
      const fileDiffs = diffs.filter(d => {
        if (d.filePath) {
          const diffFile = d.filePath.replace(/\\/g, "/");
          const scopeFile = file.path.replace(/\\/g, "/");
          return diffFile === scopeFile
            || diffFile.endsWith("/" + scopeFile)
            || scopeFile.endsWith("/" + diffFile);
        }
        return scope.affectedFiles.length === 1;
      });

      if (fileDiffs.length === 0) continue;

      const result = this.applyDiffs(file.fullContent, fileDiffs);
      const appliedCount = fileDiffs.length - result.warnings.length;

      if (result.resultCode !== file.fullContent && appliedCount > 0) {
        totalApplied += appliedCount;
        fileResults.push({
          path: file.path,
          originalCode: file.fullContent,
          patchedCode: result.resultCode,
          diffs: fileDiffs,
          warnings: result.warnings,
        });
      }
    }

    if (fileResults.length === 0) {
      this.logWarn("applyTargetedPatch: no files were modified");
      return null;
    }

    return {
      success: true,
      fileChanges: fileResults,
      totalDiffs: diffs.length,
      appliedDiffs: totalApplied,
    };
  }

  computeLineDiff(
    original: string,
    modified: string
  ): Array<{ type: "unchanged" | "added" | "removed"; content: string; lineNumber: number }> {
    const origLines = original.split("\n");
    const modLines = modified.split("\n");
    const result: Array<{ type: "unchanged" | "added" | "removed"; content: string; lineNumber: number }> = [];

    const lcs = this.longestCommonSubsequence(origLines, modLines);
    let oi = 0;
    let mi = 0;
    let li = 0;
    let lineNum = 1;

    while (oi < origLines.length || mi < modLines.length) {
      if (li < lcs.length && oi < origLines.length && mi < modLines.length && origLines[oi] === lcs[li] && modLines[mi] === lcs[li]) {
        result.push({ type: "unchanged", content: origLines[oi], lineNumber: lineNum++ });
        oi++;
        mi++;
        li++;
      } else if (oi < origLines.length && (li >= lcs.length || origLines[oi] !== lcs[li])) {
        result.push({ type: "removed", content: origLines[oi], lineNumber: lineNum++ });
        oi++;
      } else if (mi < modLines.length && (li >= lcs.length || modLines[mi] !== lcs[li])) {
        result.push({ type: "added", content: modLines[mi], lineNumber: lineNum++ });
        mi++;
      } else {
        break;
      }
    }

    return result;
  }

  private longestCommonSubsequence(a: string[], b: string[]): string[] {
    const m = a.length;
    const n = b.length;

    if (m > 500 || n > 500) {
      return this.simpleLCS(a, b);
    }

    const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (a[i - 1] === b[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1] + 1;
        } else {
          dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
        }
      }
    }

    const result: string[] = [];
    let i = m;
    let j = n;
    while (i > 0 && j > 0) {
      if (a[i - 1] === b[j - 1]) {
        result.unshift(a[i - 1]);
        i--;
        j--;
      } else if (dp[i - 1][j] > dp[i][j - 1]) {
        i--;
      } else {
        j--;
      }
    }

    return result;
  }

  private simpleLCS(a: string[], b: string[]): string[] {
    const result: string[] = [];
    let bStart = 0;
    for (const line of a) {
      const idx = b.indexOf(line, bStart);
      if (idx !== -1) {
        result.push(line);
        bStart = idx + 1;
      }
    }
    return result;
  }
}

export interface TargetedPatchResult {
  success: boolean;
  fileChanges: Array<{
    path: string;
    originalCode: string;
    patchedCode: string;
    diffs: CodeDiff[];
    warnings: string[];
  }>;
  totalDiffs: number;
  appliedDiffs: number;
}

export const diffGenerationService = DiffGenerationService.getInstance();
