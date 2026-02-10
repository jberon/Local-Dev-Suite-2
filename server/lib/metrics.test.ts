import { describe, it, expect, beforeEach } from "vitest";
import { metricsCollector } from "./metrics";

describe("MetricsCollector", () => {
  beforeEach(() => {
    metricsCollector.reset();
  });

  it("records a request and retrieves metrics", () => {
    metricsCollector.recordRequest("GET", "/api/test", 100, false);
    const metrics = metricsCollector.getMetrics();
    expect(metrics.totalRequests).toBe(1);
    expect(metrics.totalErrors).toBe(0);
    expect(metrics.endpoints["GET /api/test"]).toBeDefined();
    expect(metrics.endpoints["GET /api/test"].count).toBe(1);
    expect(metrics.endpoints["GET /api/test"].avgMs).toBe(100);
    expect(metrics.endpoints["GET /api/test"].errorRate).toBe(0);
  });

  it("accumulates multiple requests to same endpoint", () => {
    metricsCollector.recordRequest("POST", "/api/data", 50, false);
    metricsCollector.recordRequest("POST", "/api/data", 150, false);
    const metrics = metricsCollector.getMetrics();
    expect(metrics.endpoints["POST /api/data"].count).toBe(2);
    expect(metrics.endpoints["POST /api/data"].avgMs).toBe(100);
  });

  it("tracks errors", () => {
    metricsCollector.recordRequest("GET", "/api/fail", 10, true);
    metricsCollector.recordRequest("GET", "/api/fail", 10, false);
    const metrics = metricsCollector.getMetrics();
    expect(metrics.totalErrors).toBe(1);
    expect(metrics.endpoints["GET /api/fail"].errorRate).toBe(50);
  });

  it("normalizes UUID paths", () => {
    metricsCollector.recordRequest("GET", "/api/projects/550e8400-e29b-41d4-a716-446655440000", 10, false);
    const metrics = metricsCollector.getMetrics();
    expect(metrics.endpoints["GET /api/projects/:id"]).toBeDefined();
  });

  it("normalizes numeric paths", () => {
    metricsCollector.recordRequest("GET", "/api/users/123", 10, false);
    const metrics = metricsCollector.getMetrics();
    expect(metrics.endpoints["GET /api/users/:id"]).toBeDefined();
  });

  it("strips query strings", () => {
    metricsCollector.recordRequest("GET", "/api/search?q=hello", 10, false);
    const metrics = metricsCollector.getMetrics();
    expect(metrics.endpoints["GET /api/search"]).toBeDefined();
  });

  it("groups normalized paths together", () => {
    metricsCollector.recordRequest("GET", "/api/items/1", 10, false);
    metricsCollector.recordRequest("GET", "/api/items/2", 20, false);
    const metrics = metricsCollector.getMetrics();
    expect(metrics.endpoints["GET /api/items/:id"].count).toBe(2);
  });

  it("returns uptime information", () => {
    const metrics = metricsCollector.getMetrics();
    expect(metrics.uptimeMs).toBeGreaterThanOrEqual(0);
    expect(metrics.uptimeHuman).toMatch(/\d+h \d+m/);
  });

  it("reset clears all data", () => {
    metricsCollector.recordRequest("GET", "/test", 10, false);
    metricsCollector.reset();
    const metrics = metricsCollector.getMetrics();
    expect(metrics.totalRequests).toBe(0);
    expect(Object.keys(metrics.endpoints)).toHaveLength(0);
  });

  it("handles zero requests for metrics", () => {
    const metrics = metricsCollector.getMetrics();
    expect(metrics.totalRequests).toBe(0);
    expect(metrics.totalErrors).toBe(0);
  });
});
