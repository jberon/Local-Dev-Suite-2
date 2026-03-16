import { BaseService } from "../lib/base-service";

interface Pattern {
  id: string;
  projectId: string;
  category: string;
  name: string;
  code: string;
  filePath: string;
  tags: string[];
  qualityScore: number;
  successRate: number;
  createdAt: number;
}

interface PatternMatch {
  pattern: Pattern;
  relevance: number;
}

class CrossProjectKnowledgeService extends BaseService {
  private static instance: CrossProjectKnowledgeService;
  private patterns: Map<string, Pattern> = new Map();
  private idCounter = 0;

  private constructor() {
    super("CrossProjectKnowledgeService");
  }

  static getInstance(): CrossProjectKnowledgeService {
    if (!CrossProjectKnowledgeService.instance) {
      CrossProjectKnowledgeService.instance = new CrossProjectKnowledgeService();
    }
    return CrossProjectKnowledgeService.instance;
  }

  destroy(): void {
    this.patterns.clear();
    this.idCounter = 0;
  }

  private generateId(): string {
    return `cpk-${++this.idCounter}`;
  }

  private detectCategory(filePath: string, content: string): string {
    const lower = content.toLowerCase();
    const pathLower = filePath.toLowerCase();

    if (pathLower.includes("hooks/") || /export\s+function\s+use[A-Z]/.test(content)) return "hook";
    if (pathLower.includes("route") || /app\.(get|post|put|patch|delete)\s*\(/.test(content)) return "api";
    if (/\b(login|auth|jwt|password|session)\b/i.test(content)) return "auth";
    if (/\buseState\b/.test(content) && (pathLower.endsWith(".tsx") || pathLower.endsWith(".jsx"))) return "component";
    if (/\b(interface|type)\b/.test(content) && pathLower.endsWith(".ts")) return "type";

    return "utility";
  }

  private extractTags(content: string): string[] {
    const tags: string[] = [];
    const patterns: [RegExp, string][] = [
      [/\buseState\b/, "state"],
      [/\buseEffect\b/, "effect"],
      [/\buseQuery\b/, "query"],
      [/\bfetch\b/, "fetch"],
      [/\bjwt\b/i, "jwt"],
      [/\bauth\b/i, "auth"],
      [/\bapi\b/i, "api"],
      [/\brouter?\b/i, "route"],
      [/\bexport\b/, "export"],
    ];

    for (const [regex, tag] of patterns) {
      if (regex.test(content)) tags.push(tag);
    }

    const funcMatch = content.match(/(?:function|const)\s+(\w+)/g);
    if (funcMatch) {
      for (const m of funcMatch.slice(0, 3)) {
        const name = m.replace(/^(?:function|const)\s+/, "");
        if (name.length > 2) tags.push(name);
      }
    }

    return [...new Set(tags)].slice(0, 8);
  }

  extractPatterns(
    projectId: string,
    files: { path: string; content: string }[],
    qualityScore: number
  ): Pattern[] {
    if (qualityScore <= 60) return [];
    if (files.length === 0) return [];

    const extracted: Pattern[] = [];

    for (const file of files) {
      const category = this.detectCategory(file.path, file.content);
      const tags = this.extractTags(file.content);

      const funcNameMatch = file.content.match(/(?:export\s+)?(?:function|const)\s+(\w+)/);
      const name = funcNameMatch ? funcNameMatch[1] : file.path.split("/").pop()?.replace(/\.\w+$/, "") || "pattern";

      const pattern: Pattern = {
        id: this.generateId(),
        projectId,
        category,
        name,
        code: file.content,
        filePath: file.path,
        tags,
        qualityScore,
        successRate: 0.5,
        createdAt: Date.now(),
      };

      this.patterns.set(pattern.id, pattern);
      extracted.push(pattern);
    }

    return extracted;
  }

  findRelevantPatterns(query: string, maxResults = 10): PatternMatch[] {
    const lower = query.toLowerCase();
    const words = lower.split(/\s+/);
    const matches: PatternMatch[] = [];

    for (const pattern of this.patterns.values()) {
      let relevance = 0;

      for (const word of words) {
        if (pattern.name.toLowerCase().includes(word)) relevance += 3;
        if (pattern.tags.some((t) => t.toLowerCase().includes(word))) relevance += 2;
        if (pattern.code.toLowerCase().includes(word)) relevance += 1;
        if (pattern.category.toLowerCase().includes(word)) relevance += 2;
      }

      if (relevance > 0) {
        matches.push({ pattern, relevance });
      }
    }

    matches.sort((a, b) => b.relevance - a.relevance);
    return matches.slice(0, maxResults);
  }

  searchPatterns(query: string, category?: string): Pattern[] {
    const lower = query.toLowerCase();
    let results = Array.from(this.patterns.values());

    if (category) {
      results = results.filter((p) => p.category === category);
    }

    return results.filter(
      (p) =>
        p.name.toLowerCase().includes(lower) ||
        p.code.toLowerCase().includes(lower) ||
        p.tags.some((t) => t.toLowerCase().includes(lower)) ||
        p.filePath.toLowerCase().includes(lower)
    );
  }

  getPatternContext(query: string): string {
    const matches = this.findRelevantPatterns(query, 3);
    if (matches.length === 0) return "";

    return matches
      .map(
        (m) =>
          `Pattern: ${m.pattern.name} (${m.pattern.category})\nFile: ${m.pattern.filePath}\n\`\`\`\n${m.pattern.code}\n\`\`\``
      )
      .join("\n\n");
  }

  recordPatternOutcome(patternId: string, success: boolean): void {
    const pattern = this.patterns.get(patternId);
    if (!pattern) return;
    const adjustment = success ? 0.05 : -0.05;
    pattern.successRate = Math.max(0, Math.min(1, pattern.successRate + adjustment));
  }

  removePattern(patternId: string): boolean {
    return this.patterns.delete(patternId);
  }

  getLibraryStats(): { totalPatterns: number; avgQualityScore: number; categories: string[] } {
    const all = Array.from(this.patterns.values());
    const totalPatterns = all.length;
    const avgQualityScore =
      totalPatterns > 0 ? all.reduce((s, p) => s + p.qualityScore, 0) / totalPatterns : 0;
    const categories = [...new Set(all.map((p) => p.category))];
    return { totalPatterns, avgQualityScore, categories };
  }
}

export const crossProjectKnowledgeService = CrossProjectKnowledgeService.getInstance();
