import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../llm-client", () => ({
  checkConnection: vi.fn(),
  isCloudProviderActive: vi.fn(),
  checkCloudConnection: vi.fn(),
  getCloudSettings: vi.fn(),
}));
vi.mock("../../services/health-alerts.service", () => ({
  healthAlertsService: {
    getHealthStatus: vi.fn(),
    getAlerts: vi.fn(),
  },
}));
vi.mock("../../lib/constants", async () => {
  const actual = await vi.importActual("../../lib/constants");
  return {
    ...actual,
    TIMING: { HEALTH_CHECK_TIMEOUT_MS: 5000 },
    LLM: { DEFAULT_ENDPOINT: "http://localhost:1234/v1" },
  };
});
vi.mock("../../services/resilience.service", () => ({
  resilienceService: { getStats: vi.fn() },
}));
vi.mock("../../services/context-manager.service", () => ({
  contextPruningService: { getEstimationStats: vi.fn() },
}));
vi.mock("../../services/heap-monitor.service", () => ({
  heapMonitorService: { getStats: vi.fn() },
}));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));
vi.mock("../../lib/metrics", () => ({
  metricsCollector: { getMetrics: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { getCount: vi.fn() },
}));
vi.mock("../../services/llm-cache.service", () => ({
  llmCacheService: { getStats: vi.fn() },
}));
vi.mock("../../services/conversation-memory.service", () => ({
  conversationMemoryService: { getStats: vi.fn() },
}));
vi.mock("../../lib/sse", () => ({
  sseConnectionManager: { getStats: vi.fn() },
}));

import { checkConnection, isCloudProviderActive, checkCloudConnection, getCloudSettings } from "../../llm-client";
import { healthAlertsService } from "../../services/health-alerts.service";
import { resilienceService } from "../../services/resilience.service";
import { contextPruningService } from "../../services/context-manager.service";
import { heapMonitorService } from "../../services/heap-monitor.service";
import { metricsCollector } from "../../lib/metrics";
import { serviceRegistry } from "../../lib/service-registry";
import { llmCacheService } from "../../services/llm-cache.service";
import { conversationMemoryService } from "../../services/conversation-memory.service";
import { sseConnectionManager } from "../../lib/sse";

function createMockReq(overrides: any = {}): any {
  return { query: {}, params: {}, body: {}, ...overrides };
}

function createMockRes(): any {
  const res: any = {
    statusCode: 200,
    _json: null,
    _headers: {} as Record<string, string>,
  };
  res.status = vi.fn((code: number) => { res.statusCode = code; return res; });
  res.json = vi.fn((data: any) => { res._json = data; return res; });
  res.setHeader = vi.fn((k: string, v: string) => { res._headers[k] = v; return res; });
  return res;
}

let router: any;

beforeEach(async () => {
  vi.clearAllMocks();

  (isCloudProviderActive as any).mockReturnValue(false);
  (checkConnection as any).mockResolvedValue({ connected: false, error: "not running" });
  (checkCloudConnection as any).mockResolvedValue({ connected: true });
  (getCloudSettings as any).mockReturnValue({ provider: "none" });
  (serviceRegistry.getCount as any).mockReturnValue(5);
  (llmCacheService.getStats as any).mockReturnValue({ cacheSize: 10, pendingRequests: 0 });
  (conversationMemoryService.getStats as any).mockReturnValue({ projectsTracked: 3 });
  (sseConnectionManager.getStats as any).mockReturnValue({ active: 2, max: 100 });
  (healthAlertsService.getHealthStatus as any).mockReturnValue({
    overall: "healthy",
    components: {},
    lastUpdated: new Date().toISOString(),
  });
  (healthAlertsService.getAlerts as any).mockReturnValue([]);
  (resilienceService.getStats as any).mockReturnValue({ circuitBreakers: {}, bulkheads: {} });
  (contextPruningService.getEstimationStats as any).mockReturnValue({
    samples: 10,
    avgRatio: 1.5,
    totalEstimated: 500,
  });
  (heapMonitorService.getStats as any).mockReturnValue({ heapUsedMB: 50 });
  (metricsCollector.getMetrics as any).mockReturnValue({ requests: 100 });

  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("fetch not available")));

  const mod = await import("../health");
  router = mod.default;
});

function getHandler(method: string, path: string) {
  const layer = router.stack.find(
    (l: any) => l.route?.path === path && l.route?.methods[method]
  );
  if (!layer) throw new Error(`No route found: ${method} ${path}`);
  const handlers = layer.route.stack.map((s: any) => s.handle);
  return handlers[handlers.length - 1];
}

describe("GET /health (root)", () => {
  it("returns degraded status when db is null and llm not connected", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/")(req, res);
    expect(res.json).toHaveBeenCalled();
    const data = res._json;
    expect(data.status).toBe("degraded");
    expect(data.checks.database.status).toBe("degraded");
    expect(data.checks.llm).toBeDefined();
    expect(data.caches).toBeDefined();
    expect(data.uptime).toBeDefined();
    expect(data.timestamp).toBeDefined();
  });
});

describe("GET /health/ready", () => {
  it("returns ready in memory mode when services are initialized", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/ready")(req, res);
    expect(res.json).toHaveBeenCalled();
    const data = res._json;
    expect(data.ready).toBe(true);
    expect(data.mode).toBe("memory");
  });

  it("returns 503 when no services are initialized", async () => {
    (serviceRegistry.getCount as any).mockReturnValue(0);
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/ready")(req, res);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res._json.ready).toBe(false);
  });
});

describe("GET /health/live", () => {
  it("returns alive status", () => {
    const req = createMockReq();
    const res = createMockRes();
    getHandler("get", "/live")(req, res);
    expect(res.json).toHaveBeenCalled();
    const data = res._json;
    expect(data.alive).toBe(true);
    expect(data.pid).toBe(process.pid);
    expect(data.timestamp).toBeDefined();
  });
});

describe("GET /health/dashboard", () => {
  it("returns dashboard data with memory, services, health, resilience", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/dashboard")(req, res);
    expect(res.json).toHaveBeenCalled();
    const data = res._json;
    expect(data.memory).toBeDefined();
    expect(data.memory.heapUsedMB).toBeTypeOf("number");
    expect(data.services).toBeDefined();
    expect(data.health).toBeDefined();
    expect(data.resilience).toBeDefined();
    expect(data.tokenEstimation).toBeDefined();
    expect(data.recentAlerts).toEqual([]);
  });
});

describe("GET /health/heap", () => {
  it("returns heap monitor stats", () => {
    const req = createMockReq();
    const res = createMockRes();
    getHandler("get", "/heap")(req, res);
    expect(res.json).toHaveBeenCalledWith({ heapUsedMB: 50 });
  });
});

describe("GET /health/metrics", () => {
  it("returns metrics data", () => {
    const req = createMockReq();
    const res = createMockRes();
    getHandler("get", "/metrics")(req, res);
    expect(res.json).toHaveBeenCalledWith({ requests: 100 });
  });
});
