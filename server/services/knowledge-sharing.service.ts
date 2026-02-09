import { getErrorMessage } from "../lib/errors";
import logger from "../lib/logger";
import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";
import { db } from "../db";
import { knowledgeEntries as knowledgeEntriesTable } from "@shared/schema";

export interface KnowledgeEntry {
  id: string;
  projectId: string;
  projectName: string;
  prompt: string;
  patterns: string[];
  solution: string;
  category: string;
  createdAt: number;
  useCount: number;
  relevanceScore: number;
}

const CATEGORIES = ["ui", "api", "database", "auth", "testing", "deployment", "styling", "state-management", "routing", "other"] as const;
type Category = typeof CATEGORIES[number];

const CATEGORY_KEYWORDS: Record<Category, string[]> = {
  ui: ["ui", "component", "button", "modal", "dialog", "layout", "page", "screen", "widget", "menu", "navbar", "sidebar", "header", "footer", "card", "list", "table", "grid", "form field", "input", "dropdown", "tooltip", "popover", "accordion", "tab", "carousel"],
  api: ["api", "endpoint", "rest", "graphql", "fetch", "request", "response", "webhook", "microservice", "server", "express", "route handler", "middleware", "http", "cors"],
  database: ["database", "db", "sql", "postgres", "mysql", "mongo", "schema", "migration", "query", "table", "model", "orm", "drizzle", "prisma", "sequelize", "knex"],
  auth: ["auth", "authentication", "authorization", "login", "signup", "register", "password", "jwt", "token", "session", "oauth", "sso", "role", "permission", "rbac"],
  testing: ["test", "testing", "spec", "jest", "vitest", "cypress", "playwright", "unit test", "integration test", "e2e", "mock", "stub", "assertion", "coverage"],
  deployment: ["deploy", "deployment", "ci", "cd", "docker", "kubernetes", "hosting", "build", "bundle", "production", "staging", "pipeline", "github actions"],
  styling: ["style", "css", "tailwind", "sass", "scss", "theme", "dark mode", "responsive", "animation", "transition", "color", "font", "typography", "spacing"],
  "state-management": ["state", "redux", "zustand", "context", "store", "reducer", "action", "dispatch", "recoil", "jotai", "mobx", "signal", "reactive"],
  routing: ["route", "routing", "navigation", "router", "path", "url", "link", "redirect", "dynamic route", "nested route", "wouter", "react-router"],
  other: [],
};

const PATTERN_KEYWORDS: string[] = [
  "crud", "form handling", "authentication", "api integration", "responsive design",
  "real-time", "websocket", "file upload", "pagination", "search", "filter", "sorting",
  "validation", "error handling", "caching", "optimization", "lazy loading",
  "infinite scroll", "drag and drop", "charts", "dashboard", "notifications",
  "email", "payment", "subscription", "multi-tenant", "i18n", "localization",
  "accessibility", "seo", "analytics", "logging", "monitoring",
  "data visualization", "image processing", "rich text editor",
  "calendar", "scheduling", "chat", "messaging", "social media",
  "e-commerce", "shopping cart", "checkout", "inventory",
  "user profile", "settings", "admin panel", "role-based access",
  "dark mode", "theming", "animation", "transition",
  "database migration", "data seeding", "backup",
  "api rate limiting", "middleware", "cors",
  "testing", "unit testing", "integration testing", "e2e testing",
  "ci/cd", "docker", "deployment", "serverless",
  "state management", "context api", "redux", "zustand",
  "routing", "navigation", "breadcrumbs",
  "modal", "dialog", "toast", "tooltip",
  "table", "grid", "list", "tree view",
  "form wizard", "multi-step form", "stepper",
  "map", "geolocation", "location",
  "audio", "video", "media player",
  "pdf", "export", "import", "csv",
];

const MAX_ENTRIES = 200;

class KnowledgeSharingService extends BaseService {
  private static instance: KnowledgeSharingService;
  static getInstance(): KnowledgeSharingService {
    if (!KnowledgeSharingService.instance) {
      KnowledgeSharingService.instance = new KnowledgeSharingService();
    }
    return KnowledgeSharingService.instance;
  }

  constructor() { super("KnowledgeSharingService"); }

  destroy(): void {}

  private entries: KnowledgeEntry[] = [];

  extractPatterns(prompt: string): string[] {
    const lower = prompt.toLowerCase();
    const found: string[] = [];

    for (const keyword of PATTERN_KEYWORDS) {
      if (lower.includes(keyword)) {
        found.push(keyword);
      }
    }

    if (found.length === 0) {
      const words = lower.split(/\s+/).filter(w => w.length > 3);
      const unique = Array.from(new Set(words)).slice(0, 5);
      return unique;
    }

    return found;
  }

  private categorize(prompt: string): Category {
    const lower = prompt.toLowerCase();
    let bestCategory: Category = "other";
    let bestScore = 0;

    for (const cat of CATEGORIES) {
      if (cat === "other") continue;
      const keywords = CATEGORY_KEYWORDS[cat];
      let score = 0;
      for (const kw of keywords) {
        if (lower.includes(kw)) {
          score++;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestCategory = cat;
      }
    }

    return bestCategory;
  }

  findRelevant(prompt: string, limit: number = 5): KnowledgeEntry[] {
    const patterns = this.extractPatterns(prompt);
    if (patterns.length === 0) return [];

    const now = Date.now();
    const scored = this.entries.map(entry => {
      let overlap = 0;
      for (const p of patterns) {
        if (entry.patterns.includes(p)) {
          overlap++;
        }
      }
      const ageMinutes = (now - entry.createdAt) / 60000;
      const decayFactor = Math.exp(-ageMinutes / (24 * 60));
      const adjustedScore = overlap * decayFactor;
      return { entry, score: adjustedScore };
    });

    return scored
      .filter(s => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(s => {
        s.entry.useCount++;
        return s.entry;
      });
  }

  recordFromCompletion(projectId: string, projectName: string, prompt: string): void {
    const patterns = this.extractPatterns(prompt);
    const category = this.categorize(prompt);

    const entry: KnowledgeEntry = {
      id: `ke_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      projectId,
      projectName,
      prompt,
      patterns,
      solution: prompt,
      category,
      createdAt: Date.now(),
      useCount: 0,
      relevanceScore: patterns.length,
    };

    this.entries.push(entry);

    if (this.entries.length > MAX_ENTRIES) {
      this.entries.sort((a, b) => a.createdAt - b.createdAt);
      this.entries = this.entries.slice(-MAX_ENTRIES);
    }

    this.saveEntry(entry).catch(err =>
      logger.warn("Background save failed for knowledge entry", { error: getErrorMessage(err) })
    );

    logger.info("Knowledge recorded from completion", {
      projectId,
      projectName,
      category,
      patternCount: patterns.length,
    });
  }

  private async saveEntry(entry: KnowledgeEntry): Promise<void> {
    try {
      if (!db) return;
      await db.insert(knowledgeEntriesTable).values({
        id: entry.id,
        projectId: entry.projectId,
        projectName: entry.projectName,
        prompt: entry.prompt,
        patterns: entry.patterns,
        solution: entry.solution,
        category: entry.category,
        createdAt: entry.createdAt,
        useCount: entry.useCount,
        relevanceScore: entry.relevanceScore,
      }).onConflictDoUpdate({
        target: knowledgeEntriesTable.id,
        set: { useCount: entry.useCount, relevanceScore: entry.relevanceScore },
      });
    } catch (err) {
      logger.warn("Failed to persist knowledge entry", { id: entry.id, error: getErrorMessage(err) });
    }
  }

  async loadFromDb(): Promise<void> {
    try {
      if (!db) return;
      const rows = await db.select().from(knowledgeEntriesTable);
      for (const row of rows) {
        if (!this.entries.find(e => e.id === row.id)) {
          this.entries.push({
            id: row.id,
            projectId: row.projectId,
            projectName: row.projectName,
            prompt: row.prompt,
            patterns: row.patterns || [],
            solution: row.solution,
            category: row.category,
            createdAt: row.createdAt,
            useCount: row.useCount,
            relevanceScore: row.relevanceScore,
          });
        }
      }
      if (this.entries.length > MAX_ENTRIES) {
        this.entries = this.entries.slice(-MAX_ENTRIES);
      }
      logger.info("Knowledge entries loaded from database", { count: rows.length });
    } catch (err) {
      logger.warn("Failed to load knowledge entries from database", { error: getErrorMessage(err) });
    }
  }

  async initialize(): Promise<void> {
    await this.loadFromDb();
  }

  getSummaryForPrompt(prompt: string): string | null {
    const relevant = this.findRelevant(prompt, 3);
    if (relevant.length === 0) return null;

    const projectNames = Array.from(new Set(relevant.map(e => e.projectName))).join(", ");
    const allPatterns = Array.from(new Set(relevant.flatMap(e => e.patterns))).slice(0, 5).join(", ");

    return `Based on similar projects: ${projectNames} - relevant patterns: ${allPatterns}`;
  }

  getAllEntries(): KnowledgeEntry[] {
    return [...this.entries];
  }

  getStats(): { totalEntries: number; categories: Record<string, number>; mostUsedPatterns: string[] } {
    const categories: Record<string, number> = {};
    const patternCounts = new Map<string, number>();

    for (const entry of this.entries) {
      categories[entry.category] = (categories[entry.category] || 0) + 1;
      for (const p of entry.patterns) {
        patternCounts.set(p, (patternCounts.get(p) || 0) + 1);
      }
    }

    const mostUsedPatterns = Array.from(patternCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([pattern]) => pattern);

    return {
      totalEntries: this.entries.length,
      categories,
      mostUsedPatterns,
    };
  }
}

export const knowledgeSharing = lazyService(() => KnowledgeSharingService.getInstance());
