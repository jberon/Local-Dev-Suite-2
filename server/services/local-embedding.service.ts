import { BaseService } from "../lib/base-service";

interface EmbeddingConfig {
  enabled: boolean;
  cacheEnabled: boolean;
  dimensions: number;
  maxCacheSize: number;
}

class LocalEmbeddingService extends BaseService {
  private static instance: LocalEmbeddingService;
  private config: EmbeddingConfig = {
    enabled: true,
    cacheEnabled: true,
    dimensions: 768,
    maxCacheSize: 1000,
  };
  private cache: Map<string, number[]> = new Map();
  private cacheHits = 0;
  private cacheMisses = 0;

  private constructor() {
    super("LocalEmbeddingService");
  }

  static getInstance(): LocalEmbeddingService {
    if (!LocalEmbeddingService.instance) {
      LocalEmbeddingService.instance = new LocalEmbeddingService();
    }
    return LocalEmbeddingService.instance;
  }

  destroy(): void {
    this.cache.clear();
    this.cacheHits = 0;
    this.cacheMisses = 0;
  }

  configure(partial: Partial<EmbeddingConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  isEnabled(): boolean {
    return this.config.enabled;
  }

  private fallbackEmbedding(text: string): number[] {
    const dims = this.config.dimensions;
    const embedding = new Array(dims).fill(0);
    for (let i = 0; i < text.length && i < dims; i++) {
      embedding[i % dims] += text.charCodeAt(i) / 128;
    }
    const mag = Math.sqrt(embedding.reduce((s, v) => s + v * v, 0));
    if (mag > 0) {
      for (let i = 0; i < dims; i++) embedding[i] /= mag;
    }
    return embedding;
  }

  async getEmbedding(text: string): Promise<number[]> {
    if (!this.config.enabled) return this.fallbackEmbedding(text);

    if (this.config.cacheEnabled && this.cache.has(text)) {
      this.cacheHits++;
      return this.cache.get(text)!;
    }

    this.cacheMisses++;

    try {
      const response = await fetch("http://localhost:1234/v1/embeddings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: text, model: "embedding-model" }),
      });

      if (!response.ok) return this.fallbackEmbedding(text);

      const data = await response.json();
      const embedding = data.data?.[0]?.embedding;
      if (!embedding) return this.fallbackEmbedding(text);

      if (this.config.cacheEnabled) {
        if (this.cache.size >= this.config.maxCacheSize) {
          const firstKey = this.cache.keys().next().value;
          if (firstKey) this.cache.delete(firstKey);
        }
        this.cache.set(text, embedding);
      }

      return embedding;
    } catch {
      return this.fallbackEmbedding(text);
    }
  }

  async getBatchEmbeddings(texts: string[]): Promise<number[][]> {
    if (!this.config.enabled) return texts.map((t) => this.fallbackEmbedding(t));

    const results: number[][] = new Array(texts.length);
    const uncached: { index: number; text: string }[] = [];

    for (let i = 0; i < texts.length; i++) {
      if (this.config.cacheEnabled && this.cache.has(texts[i])) {
        results[i] = this.cache.get(texts[i])!;
        this.cacheHits++;
      } else {
        uncached.push({ index: i, text: texts[i] });
      }
    }

    if (uncached.length > 0) {
      try {
        const response = await fetch("http://localhost:1234/v1/embeddings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            input: uncached.map((u) => u.text),
            model: "embedding-model",
          }),
        });

        if (response.ok) {
          const data = await response.json();
          for (let i = 0; i < uncached.length; i++) {
            const embedding = data.data?.[i]?.embedding || this.fallbackEmbedding(uncached[i].text);
            results[uncached[i].index] = embedding;
            if (this.config.cacheEnabled) {
              this.cache.set(uncached[i].text, embedding);
            }
          }
        } else {
          for (const u of uncached) {
            results[u.index] = this.fallbackEmbedding(u.text);
          }
        }
      } catch {
        for (const u of uncached) {
          results[u.index] = this.fallbackEmbedding(u.text);
        }
      }
      this.cacheMisses += uncached.length;
    }

    return results;
  }

  cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) return 0;
    let dot = 0, magA = 0, magB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      magA += a[i] * a[i];
      magB += b[i] * b[i];
    }
    const denom = Math.sqrt(magA) * Math.sqrt(magB);
    return denom === 0 ? 0 : dot / denom;
  }

  async semanticSearch(
    query: string,
    documents: string[],
    topK = 5
  ): Promise<{
    matches: { document: string; similarity: number; index: number }[];
    queryEmbedding: number[];
    searchTimeMs: number;
  }> {
    const start = Date.now();
    const queryEmbedding = await this.getEmbedding(query);
    const docEmbeddings = await this.getBatchEmbeddings(documents);

    const matches = documents.map((doc, i) => ({
      document: doc,
      similarity: this.cosineSimilarity(queryEmbedding, docEmbeddings[i]),
      index: i,
    }));

    matches.sort((a, b) => b.similarity - a.similarity);

    return {
      matches: matches.slice(0, topK),
      queryEmbedding,
      searchTimeMs: Date.now() - start,
    };
  }

  async findRelevantCode(
    query: string,
    files: { path: string; content: string }[],
    topK = 3
  ): Promise<{ path: string; similarity: number }[]> {
    const queryEmb = await this.getEmbedding(query);
    const results: { path: string; similarity: number }[] = [];

    for (const file of files) {
      const fileEmb = await this.getEmbedding(file.content);
      results.push({
        path: file.path,
        similarity: this.cosineSimilarity(queryEmb, fileEmb),
      });
    }

    results.sort((a, b) => b.similarity - a.similarity);
    return results.slice(0, topK);
  }

  getCacheStats(): { size: number; maxSize: number; hitRate: number } {
    const total = this.cacheHits + this.cacheMisses;
    return {
      size: this.cache.size,
      maxSize: this.config.maxCacheSize,
      hitRate: total > 0 ? this.cacheHits / total : 0,
    };
  }

  clearCache(): void {
    this.cache.clear();
    this.cacheHits = 0;
    this.cacheMisses = 0;
  }
}

export const localEmbeddingService = LocalEmbeddingService.getInstance();
