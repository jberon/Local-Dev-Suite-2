import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";

interface CommunityTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  tags: string[];
  prompt: string;
  code: string;
  authorId: string;
  authorName: string;
  visibility: "private" | "public";
  rating: number;
  ratingCount: number;
  downloadCount: number;
  qualityScore: number;
  createdAt: number;
  updatedAt: number;
}

interface TemplateRating {
  templateId: string;
  userId: string;
  rating: number;
  review: string;
  createdAt: number;
}

interface TemplateSearchQuery {
  query?: string;
  category?: string;
  tags?: string[];
  sortBy?: "rating" | "downloads" | "newest" | "quality";
  limit?: number;
  offset?: number;
  visibility?: "public" | "private" | "all";
  authorId?: string;
}

interface TemplateSearchResult {
  templates: CommunityTemplate[];
  total: number;
  page: number;
  pageSize: number;
}

class CommunityTemplatesService extends BaseService {
  private static instance: CommunityTemplatesService | undefined;
  private templates: Map<string, CommunityTemplate> = new Map();
  private ratings: TemplateRating[] = [];

  private constructor() {
    super("CommunityTemplatesService");
  }

  static getInstance(): CommunityTemplatesService {
    if (!CommunityTemplatesService.instance) {
      CommunityTemplatesService.instance = new CommunityTemplatesService();
    }
    return CommunityTemplatesService.instance;
  }

  destroy(): void {}

  protected async doInitialize(): Promise<void> {
    this.log("Community templates service initialized");
  }

  protected async doShutdown(): Promise<void> {
    this.templates.clear();
    this.ratings = [];
  }

  saveTemplate(data: {
    name: string;
    description: string;
    category: string;
    tags: string[];
    prompt: string;
    code: string;
    authorId: string;
    authorName: string;
    visibility: "private" | "public";
    qualityScore?: number;
  }): CommunityTemplate {
    const id = `tmpl_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`;
    const now = Date.now();

    const template: CommunityTemplate = {
      id,
      name: data.name,
      description: data.description,
      category: data.category,
      tags: data.tags,
      prompt: data.prompt,
      code: data.code,
      authorId: data.authorId,
      authorName: data.authorName,
      visibility: data.visibility,
      rating: 0,
      ratingCount: 0,
      downloadCount: 0,
      qualityScore: data.qualityScore || 0,
      createdAt: now,
      updatedAt: now,
    };

    this.templates.set(id, template);
    this.log("Template saved", { id, name: data.name, visibility: data.visibility });
    return template;
  }

  getTemplate(id: string): CommunityTemplate | undefined {
    return this.templates.get(id);
  }

  updateTemplate(id: string, updates: Partial<CommunityTemplate>): CommunityTemplate | undefined {
    const template = this.templates.get(id);
    if (!template) return undefined;

    const updated = { ...template, ...updates, updatedAt: Date.now() };
    this.templates.set(id, updated);
    return updated;
  }

  deleteTemplate(id: string): boolean {
    return this.templates.delete(id);
  }

  search(query: TemplateSearchQuery): TemplateSearchResult {
    let results = Array.from(this.templates.values());

    if (query.visibility === "public") {
      results = results.filter(t => t.visibility === "public");
    } else if (query.visibility === "private" && query.authorId) {
      results = results.filter(t => t.visibility === "private" && t.authorId === query.authorId);
    } else if (query.authorId && query.visibility !== "all") {
      results = results.filter(t => t.visibility === "public" || t.authorId === query.authorId);
    } else if (query.visibility !== "all") {
      results = results.filter(t => t.visibility === "public");
    }

    if (query.query) {
      const q = query.query.toLowerCase();
      results = results.filter(t =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.tags.some(tag => tag.toLowerCase().includes(q)) ||
        t.prompt.toLowerCase().includes(q)
      );
    }

    if (query.category) {
      results = results.filter(t => t.category === query.category);
    }

    if (query.tags && query.tags.length > 0) {
      results = results.filter(t =>
        query.tags!.some(tag => t.tags.includes(tag))
      );
    }

    const sortBy = query.sortBy || "newest";
    switch (sortBy) {
      case "rating":
        results.sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount);
        break;
      case "downloads":
        results.sort((a, b) => b.downloadCount - a.downloadCount);
        break;
      case "quality":
        results.sort((a, b) => b.qualityScore - a.qualityScore);
        break;
      case "newest":
      default:
        results.sort((a, b) => b.createdAt - a.createdAt);
        break;
    }

    const limit = query.limit || 20;
    const offset = query.offset || 0;
    const total = results.length;
    const paged = results.slice(offset, offset + limit);

    return {
      templates: paged,
      total,
      page: Math.floor(offset / limit) + 1,
      pageSize: limit,
    };
  }

  rateTemplate(templateId: string, userId: string, rating: number, review: string = ""): boolean {
    const template = this.templates.get(templateId);
    if (!template) return false;

    const clampedRating = Math.max(1, Math.min(5, Math.round(rating)));

    const existingIdx = this.ratings.findIndex(r => r.templateId === templateId && r.userId === userId);
    if (existingIdx >= 0) {
      this.ratings[existingIdx] = { templateId, userId, rating: clampedRating, review, createdAt: Date.now() };
    } else {
      this.ratings.push({ templateId, userId, rating: clampedRating, review, createdAt: Date.now() });
    }

    const templateRatings = this.ratings.filter(r => r.templateId === templateId);
    const avgRating = templateRatings.reduce((sum, r) => sum + r.rating, 0) / templateRatings.length;

    template.rating = Math.round(avgRating * 10) / 10;
    template.ratingCount = templateRatings.length;
    this.templates.set(templateId, template);

    return true;
  }

  recordDownload(templateId: string): void {
    const template = this.templates.get(templateId);
    if (template) {
      template.downloadCount++;
      this.templates.set(templateId, template);
    }
  }

  getTemplateRatings(templateId: string): TemplateRating[] {
    return this.ratings.filter(r => r.templateId === templateId);
  }

  getCategories(): Array<{ name: string; count: number }> {
    const counts = new Map<string, number>();
    for (const template of this.templates.values()) {
      if (template.visibility === "public") {
        counts.set(template.category, (counts.get(template.category) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }

  getPopularTags(limit: number = 20): Array<{ tag: string; count: number }> {
    const counts = new Map<string, number>();
    for (const template of this.templates.values()) {
      if (template.visibility === "public") {
        for (const tag of template.tags) {
          counts.set(tag, (counts.get(tag) || 0) + 1);
        }
      }
    }
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  getStats() {
    const all = Array.from(this.templates.values());
    return {
      totalTemplates: all.length,
      publicTemplates: all.filter(t => t.visibility === "public").length,
      privateTemplates: all.filter(t => t.visibility === "private").length,
      totalRatings: this.ratings.length,
      totalDownloads: all.reduce((sum, t) => sum + t.downloadCount, 0),
      averageRating: all.length > 0
        ? Math.round((all.reduce((sum, t) => sum + t.rating, 0) / all.filter(t => t.ratingCount > 0).length || 0) * 10) / 10
        : 0,
      categories: this.getCategories().length,
    };
  }
}

export const communityTemplatesService = lazyService(() => CommunityTemplatesService.getInstance());
export type { CommunityTemplate, TemplateRating, TemplateSearchQuery, TemplateSearchResult };
