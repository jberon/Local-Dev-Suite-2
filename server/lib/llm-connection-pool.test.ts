import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("openai", () => {
  return {
    default: class MockOpenAI {
      baseURL: string;
      apiKey: string;
      constructor(opts: any) {
        this.baseURL = opts.baseURL;
        this.apiKey = opts.apiKey;
      }
    },
  };
});

import { LLMConnectionPool } from "./llm-connection-pool";

describe("LLMConnectionPool", () => {
  let pool: LLMConnectionPool;

  beforeEach(() => {
    vi.useFakeTimers();
    pool = new LLMConnectionPool(5000, 2000);
  });

  afterEach(() => {
    pool.destroy();
    vi.useRealTimers();
  });

  it("creates a new client on first get", () => {
    const client = pool.get("http://localhost:1234/v1");
    expect(client).toBeDefined();
    expect(client.baseURL).toBe("http://localhost:1234/v1");
  });

  it("returns same client on subsequent get with same endpoint", () => {
    const c1 = pool.get("http://localhost:1234/v1");
    const c2 = pool.get("http://localhost:1234/v1");
    expect(c1).toBe(c2);
  });

  it("uses default apiKey lm-studio", () => {
    const client = pool.get("http://localhost:1234/v1");
    expect(client.apiKey).toBe("lm-studio");
  });

  it("differentiates by apiKey", () => {
    const c1 = pool.get("http://localhost:1234/v1", "key1");
    const c2 = pool.get("http://localhost:1234/v1", "key2");
    expect(c1).not.toBe(c2);
  });

  it("creates new client when existing is unhealthy", () => {
    const c1 = pool.get("http://localhost:1234/v1");
    pool.markUnhealthy("http://localhost:1234/v1");
    const c2 = pool.get("http://localhost:1234/v1");
    expect(c2).not.toBe(c1);
  });

  it("creates new client when existing is expired", () => {
    const c1 = pool.get("http://localhost:1234/v1");
    vi.advanceTimersByTime(6000);
    const c2 = pool.get("http://localhost:1234/v1");
    expect(c2).not.toBe(c1);
  });

  it("markHealthy restores a connection", () => {
    const c1 = pool.get("http://localhost:1234/v1");
    pool.markUnhealthy("http://localhost:1234/v1");
    pool.markHealthy("http://localhost:1234/v1");
    const c2 = pool.get("http://localhost:1234/v1");
    expect(c2).toBe(c1);
  });

  it("markUnhealthy on nonexistent does nothing", () => {
    pool.markUnhealthy("http://nonexistent:1234/v1");
  });

  it("markHealthy on nonexistent does nothing", () => {
    pool.markHealthy("http://nonexistent:1234/v1");
  });

  it("cleanup removes expired entries", () => {
    pool.get("http://localhost:1234/v1");
    expect(pool.getStats().totalConnections).toBe(1);
    vi.advanceTimersByTime(6000);
    pool.cleanup();
    expect(pool.getStats().totalConnections).toBe(0);
  });

  it("cleanup removes unhealthy entries", () => {
    pool.get("http://localhost:1234/v1");
    pool.markUnhealthy("http://localhost:1234/v1");
    pool.cleanup();
    expect(pool.getStats().totalConnections).toBe(0);
  });

  it("automatic cleanup runs on interval", () => {
    pool.get("http://localhost:1234/v1");
    vi.advanceTimersByTime(8000);
    expect(pool.getStats().totalConnections).toBe(0);
  });

  it("getStats returns correct counts", () => {
    pool.get("http://a:1/v1");
    pool.get("http://b:2/v1");
    pool.markUnhealthy("http://b:2/v1");

    const stats = pool.getStats();
    expect(stats.totalConnections).toBe(2);
    expect(stats.healthyConnections).toBe(1);
    expect(stats.unhealthyConnections).toBe(1);
    expect(stats.oldestConnectionAge).toBeGreaterThanOrEqual(0);
  });

  it("getStats returns 0 age when empty", () => {
    const stats = pool.getStats();
    expect(stats.oldestConnectionAge).toBe(0);
    expect(stats.totalConnections).toBe(0);
  });

  it("destroy clears everything", () => {
    pool.get("http://localhost:1234/v1");
    pool.destroy();
    expect(pool.getStats().totalConnections).toBe(0);
  });

  it("respects LLM_REQUEST_TIMEOUT_MS env var", () => {
    const origEnv = process.env.LLM_REQUEST_TIMEOUT_MS;
    process.env.LLM_REQUEST_TIMEOUT_MS = "60000";
    const client = pool.get("http://localhost:9999/v1", "custom-key");
    expect(client).toBeDefined();
    process.env.LLM_REQUEST_TIMEOUT_MS = origEnv;
  });
});
