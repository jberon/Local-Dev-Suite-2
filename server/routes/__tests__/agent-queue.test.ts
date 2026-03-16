import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));
vi.mock("../../lib/rate-limiter", () => {
  class MockRateLimiter {}
  return {
    RateLimiter: MockRateLimiter,
    rateLimitMiddleware: vi.fn(() => (_req: any, _res: any, next: any) => next()),
  };
});
vi.mock("../../middleware/rate-limiter", () => ({
  agentQueueJobsRateLimit: (_req: any, _res: any, next: any) => next(),
  agentQueueBatchRateLimit: (_req: any, _res: any, next: any) => next(),
}));
vi.mock("../../lib/sse", () => ({
  createSSEConnection: vi.fn(() => ({
    sendData: vi.fn(),
    send: vi.fn(),
    close: vi.fn(),
    isConnected: vi.fn(() => true),
    onClose: vi.fn(),
  })),
}));
vi.mock("../../services/parallel-agent-queue.service", () => ({
  parallelAgentQueue: {
    getAllJobs: vi.fn(() => []),
    getQueueStats: vi.fn(() => ({ runningJobs: 0, queuedJobs: 0, totalJobs: 0 })),
    getResourceInfo: vi.fn(() => ({
      freeMemoryGB: 8,
      cpuUsagePercent: 20,
      totalMemoryGB: 16,
      modelSlots: { available: 4 },
    })),
    getEvents: vi.fn(() => []),
    getRecentJobs: vi.fn(() => []),
    getRunningJobs: vi.fn(() => []),
    getQueuedJobs: vi.fn(() => []),
    getJob: vi.fn(),
    enqueue: vi.fn(() => ({ id: "job-1", status: "queued" })),
    enqueueBatch: vi.fn(() => ({ jobs: [], skipped: [] })),
    pauseJob: vi.fn(),
    resumeJob: vi.fn(),
    retryJob: vi.fn(),
    cancel: vi.fn(),
    cancelByProject: vi.fn(),
    setMaxConcurrent: vi.fn(),
    clearCompleted: vi.fn(() => 5),
    restoreJobsFromDb: vi.fn(() => 3),
    saveAllJobsToDb: vi.fn(() => 2),
    updatePriority: vi.fn(),
    getEstimate: vi.fn(() => ({ estimatedTimeMs: 1000 })),
    getMetrics: vi.fn(() => ({ totalProcessed: 10 })),
    on: vi.fn(),
    off: vi.fn(),
  },
  circuitBreaker: {
    getStatus: vi.fn(() => ({})),
    reset: vi.fn(),
  },
  calculateComplexityScore: vi.fn(() => 5),
}));
vi.mock("../../services/knowledge-sharing.service", () => ({
  knowledgeSharing: {
    getAllEntries: vi.fn(() => []),
    findRelevant: vi.fn(() => []),
  },
}));
vi.mock("../../services/agent-queue/idempotency", () => ({
  idempotencyService: {
    check: vi.fn(),
    record: vi.fn(),
  },
}));
vi.mock("../../services/agent-queue/dead-letter-queue", () => ({
  deadLetterQueue: {
    getAll: vi.fn(() => []),
    getEntry: vi.fn(),
    remove: vi.fn(),
    size: vi.fn(() => 0),
  },
}));
vi.mock("../../services/agent-queue/webhook-service", () => ({
  webhookService: {
    getAll: vi.fn(() => []),
    register: vi.fn(() => ({ id: "wh-1" })),
    unregister: vi.fn(),
  },
}));
vi.mock("drizzle-orm", async () => {
  const actual = await vi.importActual("drizzle-orm");
  return {
    ...actual,
    sql: vi.fn(),
  };
});
vi.mock("../../db", () => ({ db: null }));

import { parallelAgentQueue, circuitBreaker } from "../../services/parallel-agent-queue.service";
import { knowledgeSharing } from "../../services/knowledge-sharing.service";
import { idempotencyService } from "../../services/agent-queue/idempotency";
import { deadLetterQueue } from "../../services/agent-queue/dead-letter-queue";
import { webhookService } from "../../services/agent-queue/webhook-service";

function createMockReq(overrides: any = {}): any {
  return { query: {}, params: {}, body: {}, correlationId: "test-corr", ...overrides };
}

function createMockRes(): any {
  const res: any = { statusCode: 200, _json: null };
  res.status = vi.fn((code: number) => { res.statusCode = code; return res; });
  res.json = vi.fn((data: any) => { res._json = data; return res; });
  res.setHeader = vi.fn(() => res);
  res.write = vi.fn();
  res.end = vi.fn();
  res.headersSent = false;
  return res;
}

let router: any;

beforeEach(async () => {
  vi.clearAllMocks();
  const mod = await import("../agent-queue");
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

describe("GET /models", () => {
  it("returns models and resources", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/models")(req, res);
    expect(res.json).toHaveBeenCalled();
    expect(res._json.models).toBeDefined();
    expect(res._json.models.length).toBe(4);
    expect(res._json.resources).toBeDefined();
  });
});

describe("GET /knowledge/insights", () => {
  it("returns insights with empty entries", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/knowledge/insights")(req, res);
    expect(res.json).toHaveBeenCalled();
    expect(res._json.totalEntries).toBe(0);
  });
});

describe("GET /knowledge/:projectId", () => {
  it("returns knowledge for project", async () => {
    const req = createMockReq({ params: { projectId: "proj-1" } });
    const res = createMockRes();
    await getHandler("get", "/knowledge/:projectId")(req, res);
    expect(res.json).toHaveBeenCalled();
    expect(res._json.insights).toEqual([]);
  });
});

describe("GET /jobs", () => {
  it("returns recent jobs", async () => {
    const req = createMockReq({ query: { limit: "10" } });
    const res = createMockRes();
    await getHandler("get", "/jobs")(req, res);
    expect(parallelAgentQueue.getRecentJobs).toHaveBeenCalledWith(10);
  });

  it("returns 400 for invalid query", async () => {
    const req = createMockReq({ query: { limit: "0" } });
    const res = createMockRes();
    await getHandler("get", "/jobs")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("GET /jobs/running", () => {
  it("returns running jobs", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/jobs/running")(req, res);
    expect(parallelAgentQueue.getRunningJobs).toHaveBeenCalled();
  });
});

describe("GET /jobs/:id", () => {
  it("returns job by id", async () => {
    (parallelAgentQueue.getJob as any).mockReturnValue({ id: "j1", status: "running" });
    const req = createMockReq({ params: { id: "j1" } });
    const res = createMockRes();
    await getHandler("get", "/jobs/:id")(req, res);
    expect(res._json.id).toBe("j1");
  });

  it("returns 404 for missing job", async () => {
    (parallelAgentQueue.getJob as any).mockReturnValue(null);
    const req = createMockReq({ params: { id: "missing" } });
    const res = createMockRes();
    await getHandler("get", "/jobs/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});

describe("POST /enqueue", () => {
  it("enqueues a job", async () => {
    const req = createMockReq({
      body: { projectId: "p1", projectName: "Test", prompt: "Build it" },
    });
    const res = createMockRes();
    await getHandler("post", "/enqueue")(req, res);
    expect(parallelAgentQueue.enqueue).toHaveBeenCalled();
    expect(res._json.id).toBe("job-1");
  });

  it("returns 400 for invalid body", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/enqueue")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns existing job with idempotency key", async () => {
    (idempotencyService.check as any).mockReturnValue("existing-job");
    (parallelAgentQueue.getJob as any).mockReturnValue({ id: "existing-job", status: "completed" });
    const req = createMockReq({
      body: { projectId: "p1", projectName: "Test", prompt: "Build", idempotencyKey: "key-1" },
    });
    const res = createMockRes();
    await getHandler("post", "/enqueue")(req, res);
    expect(res.statusCode).toBe(200);
    expect(res._json.id).toBe("existing-job");
  });
});

describe("POST /enqueue/batch", () => {
  it("enqueues batch of jobs", async () => {
    (parallelAgentQueue.enqueueBatch as any).mockReturnValue({
      jobs: [{ id: "j1" }],
      skipped: [],
    });
    const req = createMockReq({
      body: { items: [{ projectId: "p1", projectName: "T", prompt: "Go" }] },
    });
    const res = createMockRes();
    await getHandler("post", "/enqueue/batch")(req, res);
    expect(res._json.enqueued).toBe(1);
  });

  it("returns 400 for empty items", async () => {
    const req = createMockReq({ body: { items: [] } });
    const res = createMockRes();
    await getHandler("post", "/enqueue/batch")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /jobs/:id/pause", () => {
  it("pauses a job", async () => {
    (parallelAgentQueue.pauseJob as any).mockReturnValue(true);
    const req = createMockReq({ params: { id: "j1" } });
    const res = createMockRes();
    await getHandler("post", "/jobs/:id/pause")(req, res);
    expect(res._json.success).toBe(true);
  });

  it("returns 404 when job not found", async () => {
    (parallelAgentQueue.pauseJob as any).mockReturnValue(false);
    const req = createMockReq({ params: { id: "j1" } });
    const res = createMockRes();
    await getHandler("post", "/jobs/:id/pause")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});

describe("POST /jobs/:id/cancel", () => {
  it("cancels a job", async () => {
    (parallelAgentQueue.cancel as any).mockReturnValue(true);
    const req = createMockReq({ params: { id: "j1" } });
    const res = createMockRes();
    await getHandler("post", "/jobs/:id/cancel")(req, res);
    expect(res._json.success).toBe(true);
  });
});

describe("GET /resources", () => {
  it("returns resource info", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/resources")(req, res);
    expect(res.json).toHaveBeenCalled();
  });
});

describe("GET /stats", () => {
  it("returns queue stats", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/stats")(req, res);
    expect(parallelAgentQueue.getQueueStats).toHaveBeenCalled();
  });
});

describe("POST /config", () => {
  it("updates max concurrent", async () => {
    const req = createMockReq({ body: { maxConcurrent: 5 } });
    const res = createMockRes();
    await getHandler("post", "/config")(req, res);
    expect(parallelAgentQueue.setMaxConcurrent).toHaveBeenCalledWith(5);
    expect(res._json.success).toBe(true);
  });

  it("returns 400 for invalid config", async () => {
    const req = createMockReq({ body: { maxConcurrent: 0 } });
    const res = createMockRes();
    await getHandler("post", "/config")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /clear-completed", () => {
  it("clears completed jobs", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("post", "/clear-completed")(req, res);
    expect(res._json.cleared).toBe(5);
  });
});

describe("GET /circuit-breaker", () => {
  it("returns circuit breaker status", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/circuit-breaker")(req, res);
    expect(res._json.breakers).toBeDefined();
  });
});

describe("POST /circuit-breaker/:modelId/reset", () => {
  it("resets a circuit breaker", async () => {
    const req = createMockReq({ params: { modelId: "model-1" } });
    const res = createMockRes();
    await getHandler("post", "/circuit-breaker/:modelId/reset")(req, res);
    expect(circuitBreaker.reset).toHaveBeenCalledWith("model-1");
  });
});

describe("POST /restore", () => {
  it("restores jobs from db", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("post", "/restore")(req, res);
    expect(res._json.restored).toBe(3);
  });
});

describe("POST /save", () => {
  it("saves jobs to db", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("post", "/save")(req, res);
    expect(res._json.saved).toBe(2);
  });
});

describe("POST /jobs/:id/reorder", () => {
  it("reorders a queued job", async () => {
    (parallelAgentQueue.getJob as any).mockReturnValue({ id: "j1", status: "queued" });
    const req = createMockReq({ params: { id: "j1" }, body: { newPriority: 5 } });
    const res = createMockRes();
    await getHandler("post", "/jobs/:id/reorder")(req, res);
    expect(res._json.success).toBe(true);
  });

  it("returns 400 for non-queued job", async () => {
    (parallelAgentQueue.getJob as any).mockReturnValue({ id: "j1", status: "running" });
    const req = createMockReq({ params: { id: "j1" }, body: { newPriority: 5 } });
    const res = createMockRes();
    await getHandler("post", "/jobs/:id/reorder")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("GET /history/search", () => {
  it("returns filtered search results", async () => {
    (parallelAgentQueue.getAllJobs as any).mockReturnValue([
      { projectName: "TestProj", prompt: "build", model: "gpt", queuedAt: 1000, status: "completed" },
    ]);
    const req = createMockReq({ query: { q: "test", status: "all" } });
    const res = createMockRes();
    await getHandler("get", "/history/search")(req, res);
    expect(res._json.results).toBeDefined();
  });
});

describe("GET /events", () => {
  it("returns events", async () => {
    const req = createMockReq({ query: {} });
    const res = createMockRes();
    await getHandler("get", "/events")(req, res);
    expect(parallelAgentQueue.getEvents).toHaveBeenCalled();
  });
});

describe("POST /estimate", () => {
  it("returns estimate", async () => {
    const req = createMockReq({ body: { prompts: ["test"], projectCount: 1 } });
    const res = createMockRes();
    await getHandler("post", "/estimate")(req, res);
    expect(res._json.estimatedTimeMs).toBe(1000);
  });
});

describe("GET /metrics", () => {
  it("returns metrics", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/metrics")(req, res);
    expect(res._json.totalProcessed).toBe(10);
  });
});

describe("GET /dead-letter", () => {
  it("returns dead letter entries", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/dead-letter")(req, res);
    expect(deadLetterQueue.getAll).toHaveBeenCalled();
  });
});

describe("POST /dead-letter/:jobId/retry", () => {
  it("retries a dead letter job", async () => {
    (deadLetterQueue.getEntry as any).mockResolvedValue({
      job: { projectId: "p1", projectName: "T", prompt: "Go" },
    });
    (deadLetterQueue.remove as any).mockResolvedValue(true);
    const req = createMockReq({ params: { jobId: "dlq-1" } });
    const res = createMockRes();
    await getHandler("post", "/dead-letter/:jobId/retry")(req, res);
    expect(res._json.id).toBe("job-1");
  });

  it("returns 404 for missing entry", async () => {
    (deadLetterQueue.getEntry as any).mockResolvedValue(null);
    const req = createMockReq({ params: { jobId: "missing" } });
    const res = createMockRes();
    await getHandler("post", "/dead-letter/:jobId/retry")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});

describe("GET /webhooks", () => {
  it("returns webhooks", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/webhooks")(req, res);
    expect(webhookService.getAll).toHaveBeenCalled();
  });
});

describe("POST /webhooks", () => {
  it("registers a webhook", async () => {
    const req = createMockReq({
      body: { url: "https://example.com/hook", events: ["completed"] },
    });
    const res = createMockRes();
    await getHandler("post", "/webhooks")(req, res);
    expect(res._json.id).toBe("wh-1");
  });

  it("returns 400 for invalid webhook", async () => {
    const req = createMockReq({ body: { url: "not-a-url", events: [] } });
    const res = createMockRes();
    await getHandler("post", "/webhooks")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("DELETE /webhooks/:id", () => {
  it("unregisters a webhook", async () => {
    (webhookService.unregister as any).mockReturnValue(true);
    const req = createMockReq({ params: { id: "wh-1" } });
    const res = createMockRes();
    await getHandler("delete", "/webhooks/:id")(req, res);
    expect(res._json.success).toBe(true);
  });

  it("returns 404 for missing webhook", async () => {
    (webhookService.unregister as any).mockReturnValue(false);
    const req = createMockReq({ params: { id: "missing" } });
    const res = createMockRes();
    await getHandler("delete", "/webhooks/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
