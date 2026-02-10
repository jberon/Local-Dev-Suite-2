import { describe, it, expect, vi, beforeEach } from "vitest";
import { RateLimiter, rateLimitMiddleware } from "./rate-limiter";
import { Request, Response, NextFunction } from "express";

describe("RateLimiter", () => {
  let limiter: RateLimiter;

  beforeEach(() => {
    limiter = new RateLimiter(10, 5);
  });

  it("allows requests within the token budget", () => {
    const result = limiter.tryConsume("user1");
    expect(result.allowed).toBe(true);
    expect(result.retryAfterMs).toBe(0);
    expect(result.remaining).toBe(9);
  });

  it("decrements tokens on each consume", () => {
    for (let i = 0; i < 10; i++) {
      const result = limiter.tryConsume("user1");
      expect(result.allowed).toBe(true);
    }
    const result = limiter.tryConsume("user1");
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
    expect(result.retryAfterMs).toBeGreaterThan(0);
  });

  it("tracks separate buckets per key", () => {
    for (let i = 0; i < 10; i++) {
      limiter.tryConsume("user1");
    }
    const result = limiter.tryConsume("user2");
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(9);
  });

  it("allows consuming multiple tokens at once", () => {
    const result = limiter.tryConsume("user1", 5);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(5);

    const result2 = limiter.tryConsume("user1", 6);
    expect(result2.allowed).toBe(false);
  });

  it("refills tokens over time", () => {
    vi.useFakeTimers();
    const rl = new RateLimiter(10, 10);

    for (let i = 0; i < 10; i++) {
      rl.tryConsume("user1");
    }
    expect(rl.tryConsume("user1").allowed).toBe(false);

    vi.advanceTimersByTime(1000);

    const result = rl.tryConsume("user1");
    expect(result.allowed).toBe(true);

    vi.useRealTimers();
  });

  it("does not exceed maxTokens after refill", () => {
    vi.useFakeTimers();
    const rl = new RateLimiter(10, 100);

    vi.advanceTimersByTime(10000);

    const result = rl.tryConsume("user1");
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(9);

    vi.useRealTimers();
  });

  it("uses default constructor values", () => {
    const defaultLimiter = new RateLimiter();
    const result = defaultLimiter.tryConsume("key");
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(59);
  });
});

describe("rateLimitMiddleware", () => {
  function createMocks() {
    const req = { ip: "127.0.0.1" } as Request;
    const res = {
      setHeader: vi.fn(),
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    } as unknown as Response;
    const next = vi.fn() as NextFunction;
    return { req, res, next };
  }

  it("calls next when rate limit is not exceeded", () => {
    const limiter = new RateLimiter(10, 5);
    const middleware = rateLimitMiddleware(limiter);
    const { req, res, next } = createMocks();

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.setHeader).toHaveBeenCalledWith("X-RateLimit-Remaining", 9);
  });

  it("returns 429 when rate limit is exceeded", () => {
    const limiter = new RateLimiter(1, 1);
    const middleware = rateLimitMiddleware(limiter);
    const { req, res, next } = createMocks();

    middleware(req, res, next);
    (next as any).mockClear();

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: "Rate limit exceeded" })
    );
    expect(res.setHeader).toHaveBeenCalledWith("Retry-After", expect.any(Number));
  });

  it("uses custom key function", () => {
    const limiter = new RateLimiter(1, 1);
    const keyFn = vi.fn().mockReturnValue("custom-key");
    const middleware = rateLimitMiddleware(limiter, keyFn);
    const { req, res, next } = createMocks();

    middleware(req, res, next);

    expect(keyFn).toHaveBeenCalledWith(req);
    expect(next).toHaveBeenCalled();
  });

  it("falls back to 'unknown' when req.ip is undefined", () => {
    const limiter = new RateLimiter(10, 5);
    const middleware = rateLimitMiddleware(limiter);
    const req = { ip: undefined } as unknown as Request;
    const res = {
      setHeader: vi.fn(),
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    } as unknown as Response;
    const next = vi.fn() as NextFunction;

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
  });
});
