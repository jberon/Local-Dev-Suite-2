import { Request, Response, NextFunction } from "express";
import logger from "../lib/logger";
import { TIMING } from "../lib/constants";

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  message?: string;
  name?: string;
}

export function rateLimiter(config: RateLimitConfig) {
  const store = new Map<string, { count: number; resetAt: number }>();

  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    const keys = Array.from(store.keys());
    for (const key of keys) {
      const entry = store.get(key);
      if (entry && now > entry.resetAt) store.delete(key);
    }
  }, TIMING.CLEANUP_INTERVAL_MS);

  if (cleanupInterval.unref) cleanupInterval.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || "unknown";
    const now = Date.now();
    const entry = store.get(key);

    if (!entry || now > entry.resetAt) {
      store.set(key, { count: 1, resetAt: now + config.windowMs });
      return next();
    }

    if (entry.count >= config.maxRequests) {
      logger.warn("Rate limit exceeded", {
        ip: key,
        limiter: config.name || "unnamed",
        maxRequests: config.maxRequests,
        windowMs: config.windowMs,
      });
      return res.status(429).json({
        error: config.message || "Too many requests, please try again later",
        retryAfterMs: entry.resetAt - now
      });
    }

    entry.count++;
    return next();
  };
}

export const generateRateLimit = rateLimiter({
  name: "generate",
  windowMs: 60_000,
  maxRequests: 10,
  message: "Too many generation requests, please try again later",
});

export const chatRateLimit = rateLimiter({
  name: "chat",
  windowMs: 60_000,
  maxRequests: 20,
  message: "Too many chat requests, please try again later",
});

export const enhancePromptRateLimit = rateLimiter({
  name: "enhance-prompt",
  windowMs: 60_000,
  maxRequests: 15,
  message: "Too many enhance-prompt requests, please try again later",
});

export const agentQueueJobsRateLimit = rateLimiter({
  name: "agent-queue-jobs",
  windowMs: 60_000,
  maxRequests: 5,
  message: "Too many agent queue job requests, please try again later",
});

export const agentQueueBatchRateLimit = rateLimiter({
  name: "agent-queue-batch",
  windowMs: 60_000,
  maxRequests: 2,
  message: "Too many batch requests, please try again later",
});

export const dreamTeamRateLimit = rateLimiter({
  name: "dream-team",
  windowMs: 60_000,
  maxRequests: 10,
  message: "Too many Dream Team requests, please try again later",
});

export const discussionRateLimit = rateLimiter({
  name: "discussion",
  windowMs: 60_000,
  maxRequests: 15,
  message: "Too many discussion requests, please try again later",
});
