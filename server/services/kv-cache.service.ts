import { BaseService } from "../lib/base-service";
import crypto from "crypto";

interface KVCacheConfig {
  enabled: boolean;
  maxEntries: number;
  maxTokensPerEntry: number;
  maxTotalTokens: number;
}

interface CacheEntry {
  key: string;
  projectId: string;
  systemPrompt: string;
  messages: any[];
  model: string;
  taskType: string;
  tokenCount: number;
  hitCount: number;
  createdAt: number;
  lastAccessedAt: number;
}

class KVCacheService extends BaseService {
  private static instance: KVCacheService;
  private config: KVCacheConfig = {
    enabled: true,
    maxEntries: 100,
    maxTokensPerEntry: 8192,
    maxTotalTokens: 500000,
  };
  private entries: Map<string, CacheEntry> = new Map();
  private totalHits = 0;
  private totalMisses = 0;

  private constructor() {
    super("KVCacheService");
  }

  static getInstance(): KVCacheService {
    if (!KVCacheService.instance) {
      KVCacheService.instance = new KVCacheService();
    }
    return KVCacheService.instance;
  }

  destroy(): void {
    this.entries.clear();
    this.totalHits = 0;
    this.totalMisses = 0;
  }

  configure(partial: Partial<KVCacheConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  isEnabled(): boolean {
    return this.config.enabled;
  }

  private estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  private makeKey(projectId: string, systemPrompt: string, messages: any[], model: string): string {
    const content = JSON.stringify({ projectId, systemPrompt, messages, model });
    return crypto.createHash("sha256").update(content).digest("hex").slice(0, 16);
  }

  storeContext(projectId: string, systemPrompt: string, messages: any[], model: string, taskType: string): string {
    if (!this.config.enabled) return "";

    const totalText = systemPrompt + JSON.stringify(messages);
    const tokenCount = this.estimateTokens(totalText);
    if (tokenCount > this.config.maxTokensPerEntry) return "";

    const key = this.makeKey(projectId, systemPrompt, messages, model);

    if (this.entries.size >= this.config.maxEntries) {
      let oldest: string | null = null;
      let oldestTime = Infinity;
      for (const [k, e] of this.entries) {
        if (e.lastAccessedAt < oldestTime) {
          oldestTime = e.lastAccessedAt;
          oldest = k;
        }
      }
      if (oldest) this.entries.delete(oldest);
    }

    this.entries.set(key, {
      key,
      projectId,
      systemPrompt,
      messages,
      model,
      taskType,
      tokenCount,
      hitCount: 0,
      createdAt: Date.now(),
      lastAccessedAt: Date.now(),
    });

    return key;
  }

  findCacheHit(projectId: string, systemPrompt: string, messages: any[], model: string): {
    hit: boolean;
    entry?: CacheEntry;
    reusableTokens?: number;
  } {
    if (!this.config.enabled) {
      this.totalMisses++;
      return { hit: false };
    }

    const key = this.makeKey(projectId, systemPrompt, messages, model);
    const entry = this.entries.get(key);

    if (entry) {
      entry.hitCount++;
      entry.lastAccessedAt = Date.now();
      this.totalHits++;
      return { hit: true, entry, reusableTokens: entry.tokenCount };
    }

    this.totalMisses++;
    return { hit: false };
  }

  invalidateProject(projectId: string): number {
    let removed = 0;
    for (const [key, entry] of this.entries) {
      if (entry.projectId === projectId) {
        this.entries.delete(key);
        removed++;
      }
    }
    return removed;
  }

  invalidateEntry(key: string): boolean {
    return this.entries.delete(key);
  }

  getProjectEntries(projectId: string): CacheEntry[] {
    return Array.from(this.entries.values()).filter((e) => e.projectId === projectId);
  }

  getStats(): {
    totalEntries: number;
    totalTokensCached: number;
    hitRate: number;
    totalHits: number;
    totalMisses: number;
    avgTimeSavedMs: number;
    memoryUsageMB: number;
  } {
    const totalEntries = this.entries.size;
    let totalTokensCached = 0;
    for (const e of this.entries.values()) {
      totalTokensCached += e.tokenCount;
    }
    const total = this.totalHits + this.totalMisses;
    return {
      totalEntries,
      totalTokensCached,
      hitRate: total > 0 ? this.totalHits / total : 0,
      totalHits: this.totalHits,
      totalMisses: this.totalMisses,
      avgTimeSavedMs: this.totalHits * 50,
      memoryUsageMB: totalTokensCached * 4 / (1024 * 1024),
    };
  }

  resetStats(): void {
    this.totalHits = 0;
    this.totalMisses = 0;
  }

  clearAll(): void {
    this.entries.clear();
    this.totalHits = 0;
    this.totalMisses = 0;
  }
}

export const kvCacheService = KVCacheService.getInstance();
