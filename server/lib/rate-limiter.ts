import { Request, Response, NextFunction } from "express";

interface RateLimitBucket {
  tokens: number;
  lastRefill: number;
}

export class RateLimiter {
  private buckets = new Map<string, RateLimitBucket>();
  private maxTokens: number;
  private refillRatePerSecond: number;

  constructor(maxTokens: number = 60, refillRatePerSecond: number = 10) {
    this.maxTokens = maxTokens;
    this.refillRatePerSecond = refillRatePerSecond;
  }

  tryConsume(key: string, tokens: number = 1): { allowed: boolean; retryAfterMs: number; remaining: number } {
    const bucket = this.getOrCreateBucket(key);
    this.refill(bucket);

    if (bucket.tokens >= tokens) {
      bucket.tokens -= tokens;
      return { allowed: true, retryAfterMs: 0, remaining: Math.floor(bucket.tokens) };
    }

    const deficit = tokens - bucket.tokens;
    const retryAfterMs = Math.ceil((deficit / this.refillRatePerSecond) * 1000);
    return { allowed: false, retryAfterMs, remaining: 0 };
  }

  private getOrCreateBucket(key: string): RateLimitBucket {
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { tokens: this.maxTokens, lastRefill: Date.now() };
      this.buckets.set(key, bucket);
    }
    return bucket;
  }

  private refill(bucket: RateLimitBucket): void {
    const now = Date.now();
    const elapsed = (now - bucket.lastRefill) / 1000;
    bucket.tokens = Math.min(this.maxTokens, bucket.tokens + elapsed * this.refillRatePerSecond);
    bucket.lastRefill = now;
  }
}

export function rateLimitMiddleware(limiter: RateLimiter, keyFn?: (req: Request) => string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = keyFn ? keyFn(req) : req.ip || "unknown";
    const result = limiter.tryConsume(key);

    res.setHeader("X-RateLimit-Remaining", result.remaining);

    if (!result.allowed) {
      res.setHeader("Retry-After", Math.ceil(result.retryAfterMs / 1000));
      return res.status(429).json({ error: "Rate limit exceeded", retryAfterMs: result.retryAfterMs });
    }
    next();
  };
}
