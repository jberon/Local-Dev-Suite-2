import { describe, it, expect, beforeEach } from "vitest";
import { RateLimiter } from "../../lib/rate-limiter";

describe("RateLimiter", () => {
  let limiter: RateLimiter;

  beforeEach(() => {
    limiter = new RateLimiter(10, 5);
  });

  it("should allow requests when bucket is full", () => {
    const result = limiter.tryConsume("user1");
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(9);
  });

  it("should consume multiple tokens", () => {
    const result = limiter.tryConsume("user1", 5);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(5);
  });

  it("should reject when tokens exhausted", () => {
    limiter.tryConsume("user1", 10);
    const result = limiter.tryConsume("user1", 1);
    expect(result.allowed).toBe(false);
    expect(result.retryAfterMs).toBeGreaterThan(0);
    expect(result.remaining).toBe(0);
  });

  it("should track different keys independently", () => {
    limiter.tryConsume("user1", 10);
    const result = limiter.tryConsume("user2", 1);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(9);
  });

  it("should reject when requesting more tokens than available", () => {
    limiter.tryConsume("user1", 8);
    const result = limiter.tryConsume("user1", 5);
    expect(result.allowed).toBe(false);
  });

  it("should start with maxTokens for new keys", () => {
    const customLimiter = new RateLimiter(20, 1);
    const result = customLimiter.tryConsume("new-user", 1);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(19);
  });
});
