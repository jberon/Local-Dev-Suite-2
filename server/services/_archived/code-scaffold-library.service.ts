import { BaseService, ManagedMap } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";
import {
  type AppCategory,
  type Scaffold,
  type ScaffoldMatch,
  CATEGORY_KEYWORDS,
  SCAFFOLD_TEMPLATES,
} from "./scaffold-templates";

export type { AppCategory, Scaffold, ScaffoldMatch };
export { CATEGORY_KEYWORDS };

class CodeScaffoldLibraryService extends BaseService {
  private static instance: CodeScaffoldLibraryService;
  private scaffolds!: ManagedMap<string, Scaffold>;

  private constructor() {
    super("CodeScaffoldLibraryService");
    this.scaffolds = this.createManagedMap<string, Scaffold>({ maxSize: 200, strategy: "lru" });
    this.initializeScaffolds();
  }

  static getInstance(): CodeScaffoldLibraryService {
    if (!CodeScaffoldLibraryService.instance) {
      CodeScaffoldLibraryService.instance = new CodeScaffoldLibraryService();
    }
    return CodeScaffoldLibraryService.instance;
  }

  private initializeScaffolds(): void {
    for (const scaffold of SCAFFOLD_TEMPLATES) {
      const id = `scaffold_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      this.scaffolds.set(id, { ...scaffold, id, usageCount: 0 });
    }

    this.log("Scaffolds initialized", { count: this.scaffolds.size });
  }

  classifyPrompt(prompt: string): AppCategory[] {
    const lower = prompt.toLowerCase();
    const scores: [AppCategory, number][] = [];

    for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS) as [AppCategory, string[]][]) {
      if (category === "general") continue;
      let score = 0;
      for (const kw of keywords) {
        if (lower.includes(kw)) score += 1;
      }
      if (score > 0) scores.push([category, score]);
    }

    scores.sort((a, b) => b[1] - a[1]);

    if (scores.length === 0) return ["general"];
    return scores.slice(0, 3).map(s => s[0]);
  }

  findRelevantScaffolds(prompt: string, maxResults: number = 5): ScaffoldMatch[] {
    const categories = this.classifyPrompt(prompt);
    const lower = prompt.toLowerCase();
    const matches: ScaffoldMatch[] = [];

    for (const scaffold of Array.from(this.scaffolds.values())) {
      let relevance = 0;
      let reason = "";

      const categoryIdx = categories.indexOf(scaffold.category);
      if (categoryIdx !== -1) {
        relevance += (3 - categoryIdx) * 0.3;
        reason = `Category match: ${scaffold.category}`;
      }

      let tagMatches = 0;
      for (const tag of scaffold.tags) {
        if (lower.includes(tag)) {
          tagMatches++;
          relevance += 0.15;
        }
      }
      if (tagMatches > 0) reason += (reason ? "; " : "") + `${tagMatches} tag matches`;

      if (lower.includes(scaffold.name.toLowerCase())) {
        relevance += 0.5;
        reason += (reason ? "; " : "") + "Name match";
      }

      relevance *= scaffold.successRate;

      if (relevance > 0.1) {
        matches.push({ scaffold, relevance, reason });
      }
    }

    matches.sort((a, b) => b.relevance - a.relevance);
    return matches.slice(0, maxResults);
  }

  buildScaffoldPromptInjection(prompt: string, maxTokenBudget: number = 3000): string {
    const matches = this.findRelevantScaffolds(prompt, 4);
    if (matches.length === 0) return "";

    const parts: string[] = [
      "\n\n## Reference Code Scaffolds",
      "Use these validated patterns as starting points. Adapt and customize them to fit the specific requirements:",
    ];

    let tokenEstimate = 50;

    for (const match of matches) {
      const scaffoldText = `\n### ${match.scaffold.name}\n${match.scaffold.description}\n\`\`\`tsx\n${match.scaffold.code}\n\`\`\``;
      const scaffoldTokens = Math.ceil(scaffoldText.length / 4);

      if (tokenEstimate + scaffoldTokens > maxTokenBudget) break;

      parts.push(scaffoldText);
      tokenEstimate += scaffoldTokens;
      match.scaffold.usageCount++;
    }

    if (parts.length <= 2) return "";
    return parts.join("\n");
  }

  recordOutcome(scaffoldId: string, success: boolean): void {
    const scaffold = this.scaffolds.get(scaffoldId);
    if (scaffold) {
      const weight = 0.05;
      scaffold.successRate = success
        ? Math.min(1, scaffold.successRate + weight)
        : Math.max(0, scaffold.successRate - weight * 2);
    }
  }

  getAll(): Scaffold[] {
    return Array.from(this.scaffolds.values());
  }

  getByCategory(category: AppCategory): Scaffold[] {
    return Array.from(this.scaffolds.values()).filter(s => s.category === category);
  }

  getStats(): { total: number; byCategory: Record<string, number>; topUsed: { name: string; count: number }[] } {
    const byCategory: Record<string, number> = {};
    const all = Array.from(this.scaffolds.values());
    for (const s of all) {
      byCategory[s.category] = (byCategory[s.category] || 0) + 1;
    }
    const topUsed = [...all].sort((a, b) => b.usageCount - a.usageCount).slice(0, 5).map(s => ({ name: s.name, count: s.usageCount }));
    return { total: all.length, byCategory, topUsed };
  }

  destroy(): void {
    this.scaffolds.clear();
    this.log("CodeScaffoldLibraryService destroyed");
  }
}

export const codeScaffoldLibraryService = lazyService(() => CodeScaffoldLibraryService.getInstance());
