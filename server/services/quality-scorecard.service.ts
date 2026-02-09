import { codeVerifier } from "./agent-queue/code-verifier";
import logger from "../lib/logger";
import { BaseService } from "../lib/base-service";

export interface QualityScore {
  compileCheck: { passed: boolean; errors?: string[] };
  renderCheck: { passed: boolean; errors?: string[] };
  promptMatchScore: number;
  overallGrade: "A" | "B" | "C" | "D" | "F";
  timestamp: string;
}

export class QualityScorecardService extends BaseService {
  constructor() { super("QualityScorecardService"); }

  destroy(): void {}

  async evaluate(generatedCode: string, prompt: string): Promise<QualityScore> {
    const compileCheck = this.checkCompile(generatedCode);
    const renderCheck = this.checkRender(generatedCode);
    const promptMatchScore = this.calculatePromptMatch(generatedCode, prompt);
    const overallGrade = this.calculateGrade(compileCheck.passed, renderCheck.passed, promptMatchScore);

    return {
      compileCheck,
      renderCheck,
      promptMatchScore,
      overallGrade,
      timestamp: new Date().toISOString(),
    };
  }

  private checkCompile(code: string): { passed: boolean; errors?: string[] } {
    if (!code || !code.trim()) {
      return { passed: false, errors: ["No code generated"] };
    }

    const files = [{ path: "generated.tsx", content: code }];
    const result = codeVerifier.verify(files);

    if (!result.passed) {
      return {
        passed: false,
        errors: result.errors.map((e) => e.message),
      };
    }

    return { passed: true };
  }

  private checkRender(code: string): { passed: boolean; errors?: string[] } {
    if (!code || !code.trim()) {
      return { passed: false, errors: ["No code to render"] };
    }

    const errors: string[] = [];

    const hasReturn = /return\s*\(/.test(code) || /return\s*</.test(code);
    const hasJSX = /<[A-Z][a-zA-Z]*[\s/>]/.test(code) || /<div[\s/>]/.test(code) || /<[a-z]+[\s/>]/.test(code);
    const hasRender = /ReactDOM\.render|createRoot|render\(/.test(code);
    const hasExport = /export\s+(default\s+)?function|export\s+(default\s+)?class|export\s+default\s+/.test(code);

    if (!hasJSX && !hasReturn) {
      errors.push("No JSX or return statement found");
    }

    if (!hasExport && !hasRender) {
      errors.push("No export or render call found");
    }

    const hasUnclosedTags = this.checkUnclosedJSXTags(code);
    if (hasUnclosedTags) {
      errors.push("Potentially unclosed JSX tags detected");
    }

    return {
      passed: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
    };
  }

  private checkUnclosedJSXTags(code: string): boolean {
    const tagPattern = /<([A-Z][a-zA-Z]*)[^/>]*>/g;
    const selfClosingPattern = /<([A-Z][a-zA-Z]*)[^>]*\/>/g;
    const closingPattern = /<\/([A-Z][a-zA-Z]*)>/g;

    const opened = new Map<string, number>();
    let match;

    while ((match = tagPattern.exec(code)) !== null) {
      const tag = match[1];
      opened.set(tag, (opened.get(tag) || 0) + 1);
    }

    while ((match = selfClosingPattern.exec(code)) !== null) {
      const tag = match[1];
      opened.set(tag, (opened.get(tag) || 0) - 1);
    }

    while ((match = closingPattern.exec(code)) !== null) {
      const tag = match[1];
      opened.set(tag, (opened.get(tag) || 0) - 1);
    }

    for (const [, count] of Array.from(opened)) {
      if (count > 2) return true;
    }

    return false;
  }

  calculatePromptMatch(code: string, prompt: string): number {
    if (!prompt || !code) return 0;

    const stopWords = new Set([
      "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
      "have", "has", "had", "do", "does", "did", "will", "would", "could",
      "should", "may", "might", "shall", "can", "need", "dare", "ought",
      "used", "to", "of", "in", "for", "on", "with", "at", "by", "from",
      "as", "into", "through", "during", "before", "after", "above", "below",
      "between", "out", "off", "over", "under", "again", "further", "then",
      "once", "and", "but", "or", "nor", "not", "so", "yet", "both", "either",
      "neither", "each", "every", "all", "any", "few", "more", "most", "other",
      "some", "such", "no", "only", "own", "same", "than", "too", "very",
      "just", "because", "i", "me", "my", "we", "our", "you", "your", "it",
      "its", "they", "them", "their", "what", "which", "who", "whom", "this",
      "that", "these", "those", "am", "if", "up", "about", "make", "create",
      "build", "add", "please", "want", "like", "app", "application", "page",
      "website", "component", "using", "use",
    ]);

    const keywords = prompt
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w));

    const uniqueKeywords = Array.from(new Set(keywords));
    if (uniqueKeywords.length === 0) return 100;

    const codeLower = code.toLowerCase();
    let matched = 0;

    for (const keyword of uniqueKeywords) {
      if (codeLower.includes(keyword)) {
        matched++;
      }
    }

    return Math.round((matched / uniqueKeywords.length) * 100);
  }

  private calculateGrade(
    compilePassed: boolean,
    renderPassed: boolean,
    promptMatch: number
  ): "A" | "B" | "C" | "D" | "F" {
    let score = 0;

    if (compilePassed) score += 35;
    if (renderPassed) score += 35;
    score += (promptMatch / 100) * 30;

    if (score >= 90) return "A";
    if (score >= 75) return "B";
    if (score >= 60) return "C";
    if (score >= 40) return "D";
    return "F";
  }
}

export const qualityScorecardService = new QualityScorecardService();
