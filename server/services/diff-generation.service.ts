import logger from "../lib/logger";
import { BaseService } from "../lib/base-service";
import type { ChangeScope, CodeSection } from "./change-scope-analyzer.service";

interface CodeDiff {
  type: "add" | "remove" | "replace";
  location: string;
  originalCode?: string;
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
      const validDiffs = parsed.filter((diff: any) => {
        const hasType = ["add", "remove", "replace"].includes(diff.type);
        const hasLocation = typeof diff.location === "string" && diff.location.length > 0;
        const hasNewCode = diff.type === "remove" || (typeof diff.newCode === "string" && diff.newCode.length > 0);
        const hasExplanation = typeof diff.explanation === "string" && diff.explanation.length > 0;

        return hasType && hasLocation && hasNewCode && hasExplanation;
      });

      if (validDiffs.length === 0) {
        this.logWarn("parseDiffs: no valid diffs found");
        return null;
      }

      return validDiffs as CodeDiff[];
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
            // Find the location and insert after it
            const locationIndex = this.findCodeLocation(resultCode, diff.location);
            if (locationIndex === -1) {
              warnings.push(`Could not find location "${diff.location}" for add operation`);
              break;
            }

            // Find end of that line
            const lineEndIndex = resultCode.indexOf("\n", locationIndex);
            const insertIndex = lineEndIndex === -1 ? resultCode.length : lineEndIndex + 1;

            resultCode = resultCode.slice(0, insertIndex) + diff.newCode + "\n" + resultCode.slice(insertIndex);
            this.log(`Applied add diff at location: ${diff.location}`);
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

    return `You are a precise code editor. Make ONLY the specific changes requested. Do NOT rewrite unrelated code.

USER REQUEST: ${userPrompt}

AFFECTED CODE:
${fileSections.join("\n\n")}

INSTRUCTIONS:
1. Output ONLY a JSON array of diff operations.
2. Each operation modifies a specific section shown above.
3. Use "replace" to change existing code, "add" to insert new code, "remove" to delete code.
4. The "originalCode" field must contain the EXACT code snippet to find (copy from above).
5. Make the minimum changes needed to fulfill the request.
6. Preserve all surrounding code, imports, and logic not related to the change.

RESPONSE FORMAT:
\`\`\`json
[
  {
    "type": "replace",
    "location": "in ComponentName function",
    "originalCode": "exact code to find",
    "newCode": "replacement code",
    "explanation": "what was changed and why"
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
      const result = this.applyDiffs(file.fullContent, diffs);
      const appliedCount = diffs.length - result.warnings.length;

      if (result.resultCode !== file.fullContent && appliedCount > 0) {
        totalApplied += appliedCount;
        fileResults.push({
          path: file.path,
          originalCode: file.fullContent,
          patchedCode: result.resultCode,
          diffs: result.diffs,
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
