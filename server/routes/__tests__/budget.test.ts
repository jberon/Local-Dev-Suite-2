import { describe, it, expect, vi, beforeEach } from "vitest";

const mockBudgetControlService = {
  checkBudget: vi.fn(),
  setLimits: vi.fn(),
};

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../services/budget-control.service", () => ({
  budgetControlService: mockBudgetControlService,
}));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));

function createMockReq(overrides: any = {}): any {
  return { query: {}, params: {}, body: {}, ...overrides };
}

function createMockRes(): any {
  const res: any = { statusCode: 200, _json: null, _headers: {} as Record<string, string> };
  res.status = vi.fn((code: number) => { res.statusCode = code; return res; });
  res.json = vi.fn((data: any) => { res._json = data; return res; });
  res.setHeader = vi.fn((k: string, v: string) => { res._headers[k] = v; return res; });
  return res;
}

let router: any;

beforeEach(async () => {
  vi.clearAllMocks();
  const mod = await import("../budget");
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

describe("GET /:id/budget", () => {
  it("returns budget status for a project", async () => {
    const status = { tokenLimit: 10000, costLimit: 5.0, tokensUsed: 3000, costUsed: 1.5, withinBudget: true };
    mockBudgetControlService.checkBudget.mockResolvedValue(status);
    const req = createMockReq({ params: { id: "proj-1" } });
    const res = createMockRes();
    await getHandler("get", "/:id/budget")(req, res);
    expect(mockBudgetControlService.checkBudget).toHaveBeenCalledWith("proj-1");
    expect(res._json).toEqual(status);
  });

  it("returns 500 when service throws", async () => {
    mockBudgetControlService.checkBudget.mockRejectedValue(new Error("service error"));
    const req = createMockReq({ params: { id: "proj-1" } });
    const res = createMockRes();
    await getHandler("get", "/:id/budget")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("service error");
  });
});

describe("PUT /:id/budget", () => {
  it("sets budget limits and returns updated status", async () => {
    const status = { tokenLimit: 50000, costLimit: 10.0, tokensUsed: 0, costUsed: 0, withinBudget: true };
    mockBudgetControlService.setLimits.mockResolvedValue(undefined);
    mockBudgetControlService.checkBudget.mockResolvedValue(status);
    const req = createMockReq({
      params: { id: "proj-1" },
      body: { tokenLimit: 50000, costLimit: 10.0 },
    });
    const res = createMockRes();
    await getHandler("put", "/:id/budget")(req, res);
    expect(mockBudgetControlService.setLimits).toHaveBeenCalledWith("proj-1", 50000, 10.0);
    expect(mockBudgetControlService.checkBudget).toHaveBeenCalledWith("proj-1");
    expect(res._json).toEqual(status);
  });

  it("allows null token and cost limits", async () => {
    const status = { tokenLimit: null, costLimit: null };
    mockBudgetControlService.setLimits.mockResolvedValue(undefined);
    mockBudgetControlService.checkBudget.mockResolvedValue(status);
    const req = createMockReq({
      params: { id: "proj-1" },
      body: { tokenLimit: null, costLimit: null },
    });
    const res = createMockRes();
    await getHandler("put", "/:id/budget")(req, res);
    expect(mockBudgetControlService.setLimits).toHaveBeenCalledWith("proj-1", null, null);
    expect(res._json).toEqual(status);
  });

  it("returns 400 for invalid budget data", async () => {
    const req = createMockReq({
      params: { id: "proj-1" },
      body: { tokenLimit: "not-a-number", costLimit: 10.0 },
    });
    const res = createMockRes();
    await getHandler("put", "/:id/budget")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("Invalid budget data");
  });

  it("returns 400 for negative token limit", async () => {
    const req = createMockReq({
      params: { id: "proj-1" },
      body: { tokenLimit: -100, costLimit: 10.0 },
    });
    const res = createMockRes();
    await getHandler("put", "/:id/budget")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 400 for zero cost limit", async () => {
    const req = createMockReq({
      params: { id: "proj-1" },
      body: { tokenLimit: 1000, costLimit: 0 },
    });
    const res = createMockRes();
    await getHandler("put", "/:id/budget")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 500 when setLimits throws", async () => {
    mockBudgetControlService.setLimits.mockRejectedValue(new Error("budget write error"));
    const req = createMockReq({
      params: { id: "proj-1" },
      body: { tokenLimit: 1000, costLimit: 5.0 },
    });
    const res = createMockRes();
    await getHandler("put", "/:id/budget")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("budget write error");
  });

  it("returns 400 for missing body fields", async () => {
    const req = createMockReq({
      params: { id: "proj-1" },
      body: {},
    });
    const res = createMockRes();
    await getHandler("put", "/:id/budget")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});
