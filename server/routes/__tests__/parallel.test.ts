import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));
vi.mock("../../services/model-pool-manager.service", () => ({
  modelPoolManager: {
    discoverModels: vi.fn(),
    getStats: vi.fn(() => ({ totalSlots: 4, busySlots: 0, availableSlots: 4 })),
    getSlots: vi.fn(() => []),
    configure: vi.fn(),
    setMaxSlotsPerModel: vi.fn(),
    setRoleAssignment: vi.fn(),
    startDiscovery: vi.fn(),
    stopDiscovery: vi.fn(),
  },
}));
vi.mock("../../services/parallel-pipeline.service", () => ({
  parallelPipelineService: {
    getConfig: vi.fn(() => ({ maxParallel: 3 })),
    configure: vi.fn(),
    getExecutionState: vi.fn(() => ({ running: false })),
  },
}));

import { modelPoolManager } from "../../services/model-pool-manager.service";
import { parallelPipelineService } from "../../services/parallel-pipeline.service";

function createMockReq(overrides: any = {}): any {
  return { query: {}, params: {}, body: {}, ...overrides };
}

function createMockRes(): any {
  const res: any = { statusCode: 200, _json: null };
  res.status = vi.fn((code: number) => { res.statusCode = code; return res; });
  res.json = vi.fn((data: any) => { res._json = data; return res; });
  return res;
}

let router: any;

beforeEach(async () => {
  vi.clearAllMocks();
  const mod = await import("../parallel");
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

describe("GET /pool/discover", () => {
  it("returns discovered models", async () => {
    const models = new Map([["http://localhost:1234/v1", [{ id: "m1" }]]]);
    (modelPoolManager.discoverModels as any).mockResolvedValue(models);
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/pool/discover")(req, res);
    expect(res._json.success).toBe(true);
    expect(res._json.models).toBeDefined();
  });

  it("returns 500 on error", async () => {
    (modelPoolManager.discoverModels as any).mockRejectedValue(new Error("Network error"));
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/pool/discover")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.success).toBe(false);
  });
});

describe("GET /pool/stats", () => {
  it("returns pool stats", () => {
    const req = createMockReq();
    const res = createMockRes();
    getHandler("get", "/pool/stats")(req, res);
    expect(modelPoolManager.getStats).toHaveBeenCalled();
  });
});

describe("GET /pool/slots", () => {
  it("returns pool slots", () => {
    const req = createMockReq();
    const res = createMockRes();
    getHandler("get", "/pool/slots")(req, res);
    expect(modelPoolManager.getSlots).toHaveBeenCalled();
  });
});

describe("POST /pool/configure", () => {
  it("configures with endpoints", () => {
    const req = createMockReq({
      body: { endpoints: ["http://localhost:1234/v1"], maxSlotsPerModel: 5 },
    });
    const res = createMockRes();
    getHandler("post", "/pool/configure")(req, res);
    expect(modelPoolManager.configure).toHaveBeenCalledWith({ endpoints: ["http://localhost:1234/v1"] });
    expect(modelPoolManager.setMaxSlotsPerModel).toHaveBeenCalledWith(5);
    expect(res._json.success).toBe(true);
  });

  it("configures role assignments", () => {
    const req = createMockReq({
      body: { roleAssignments: { "model-1": "planner" } },
    });
    const res = createMockRes();
    getHandler("post", "/pool/configure")(req, res);
    expect(modelPoolManager.setRoleAssignment).toHaveBeenCalledWith("model-1", "planner");
  });
});

describe("POST /pool/start-discovery", () => {
  it("starts discovery", () => {
    const req = createMockReq({ body: { intervalMs: 5000 } });
    const res = createMockRes();
    getHandler("post", "/pool/start-discovery")(req, res);
    expect(modelPoolManager.startDiscovery).toHaveBeenCalledWith(5000);
    expect(res._json.success).toBe(true);
  });
});

describe("POST /pool/stop-discovery", () => {
  it("stops discovery", () => {
    const req = createMockReq();
    const res = createMockRes();
    getHandler("post", "/pool/stop-discovery")(req, res);
    expect(modelPoolManager.stopDiscovery).toHaveBeenCalled();
  });
});

describe("POST /pool/role", () => {
  it("sets role assignment", () => {
    const req = createMockReq({ body: { model: "m1", role: "builder" } });
    const res = createMockRes();
    getHandler("post", "/pool/role")(req, res);
    expect(modelPoolManager.setRoleAssignment).toHaveBeenCalledWith("m1", "builder");
    expect(res._json.success).toBe(true);
  });

  it("returns 400 when model or role missing", () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    getHandler("post", "/pool/role")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 400 for invalid role", () => {
    const req = createMockReq({ body: { model: "m1", role: "invalid" } });
    const res = createMockRes();
    getHandler("post", "/pool/role")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("GET /pipeline/config", () => {
  it("returns pipeline config", () => {
    const req = createMockReq();
    const res = createMockRes();
    getHandler("get", "/pipeline/config")(req, res);
    expect(parallelPipelineService.getConfig).toHaveBeenCalled();
  });
});

describe("POST /pipeline/configure", () => {
  it("updates pipeline config", () => {
    const req = createMockReq({ body: { maxParallel: 5 } });
    const res = createMockRes();
    getHandler("post", "/pipeline/configure")(req, res);
    expect(parallelPipelineService.configure).toHaveBeenCalledWith({ maxParallel: 5 });
    expect(res._json.success).toBe(true);
  });
});

describe("GET /pipeline/state", () => {
  it("returns pipeline execution state", () => {
    const req = createMockReq();
    const res = createMockRes();
    getHandler("get", "/pipeline/state")(req, res);
    expect(parallelPipelineService.getExecutionState).toHaveBeenCalled();
  });
});

describe("GET /orchestrator/status", () => {
  it("returns fallback on import failure", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/orchestrator/status")(req, res);
    expect(res.json).toHaveBeenCalled();
  });
});

describe("GET /performance/stats", () => {
  it("returns fallback on import failure", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/performance/stats")(req, res);
    expect(res.json).toHaveBeenCalled();
  });
});

describe("GET /performance/best-model", () => {
  it("returns fallback on import failure", async () => {
    const req = createMockReq({ query: { role: "any", prompt: "test" } });
    const res = createMockRes();
    await getHandler("get", "/performance/best-model")(req, res);
    expect(res.json).toHaveBeenCalled();
  });
});
