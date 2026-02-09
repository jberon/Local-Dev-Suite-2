import logger from "./logger";

interface MetricEntry {
  count: number;
  totalMs: number;
  errors: number;
  lastUpdated: number;
}

class MetricsCollector {
  private endpoints = new Map<string, MetricEntry>();
  private startTime = Date.now();

  recordRequest(method: string, path: string, durationMs: number, isError: boolean) {
    const key = `${method} ${this.normalizePath(path)}`;
    const entry = this.endpoints.get(key) || { count: 0, totalMs: 0, errors: 0, lastUpdated: 0 };
    entry.count++;
    entry.totalMs += durationMs;
    if (isError) entry.errors++;
    entry.lastUpdated = Date.now();
    this.endpoints.set(key, entry);
  }

  private normalizePath(path: string): string {
    return path
      .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "/:id")
      .replace(/\/\d+/g, "/:id")
      .split("?")[0];
  }

  getMetrics() {
    const uptimeMs = Date.now() - this.startTime;
    const entries: Record<string, { count: number; avgMs: number; errorRate: number }> = {};
    for (const [key, entry] of Array.from(this.endpoints.entries())) {
      entries[key] = {
        count: entry.count,
        avgMs: entry.count > 0 ? Math.round(entry.totalMs / entry.count) : 0,
        errorRate: entry.count > 0 ? Math.round((entry.errors / entry.count) * 100) : 0,
      };
    }
    return {
      uptimeMs,
      uptimeHuman: `${Math.floor(uptimeMs / 3600000)}h ${Math.floor((uptimeMs % 3600000) / 60000)}m`,
      totalRequests: Array.from(this.endpoints.values()).reduce((sum, e) => sum + e.count, 0),
      totalErrors: Array.from(this.endpoints.values()).reduce((sum, e) => sum + e.errors, 0),
      endpoints: entries,
    };
  }

  reset() {
    this.endpoints.clear();
  }
}

export const metricsCollector = new MetricsCollector();
