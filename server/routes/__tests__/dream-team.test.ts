import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));
vi.mock("../../lib/constants", async () => {
  const actual = await vi.importActual("../../lib/constants");
  return {
    ...actual,
    LLM: { DEFAULT_ENDPOINT: "http://localhost:1234/v1" },
  };
});
vi.mock("../../middleware/rate-limiter", () => ({
  dreamTeamRateLimit: (_req: any, _res: any, next: any) => next(),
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

const mockService = {
  getFullTeam: vi.fn(),
  getActivityLog: vi.fn(),
  getBusinessCase: vi.fn(),
  getReadme: vi.fn(),
  generateBusinessCase: vi.fn(),
  analyzeAndCreateSpecialists: vi.fn(),
  generateReadme: vi.fn(),
};

vi.mock("../../services/dream-team.service", () => ({
  createDreamTeamService: vi.fn(() => mockService),
}));

vi.mock("@shared/schema", () => ({
  CORE_DREAM_TEAM: [
    { id: "strategist", name: "Strategist", title: "Chief Strategist" },
  ],
}));

vi.mock("../../llm-client", () => ({
  createLLMClient: vi.fn(() => ({
    chat: {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [{ message: { content: '[]' } }],
        }),
      },
    },
  })),
}));

function createMockReq(overrides: any = {}): any {
  return { query: {}, params: {}, body: {}, ...overrides };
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
  const mod = await import("../dream-team");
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

describe("GET /members", () => {
  it("returns core dream team members", () => {
    const req = createMockReq();
    const res = createMockRes();
    getHandler("get", "/members")(req, res);
    expect(res.json).toHaveBeenCalled();
    expect(res._json.core).toBeDefined();
    expect(res._json.description).toBeDefined();
  });
});

describe("GET /projects/:projectId/team", () => {
  it("returns full team for project", async () => {
    mockService.getFullTeam.mockResolvedValue({ core: [], specialists: [] });
    const req = createMockReq({ params: { projectId: "p1" }, query: {} });
    const res = createMockRes();
    await getHandler("get", "/projects/:projectId/team")(req, res);
    expect(mockService.getFullTeam).toHaveBeenCalledWith("p1");
    expect(res.json).toHaveBeenCalled();
  });
});

describe("GET /projects/:projectId/activity", () => {
  it("returns activity logs", async () => {
    mockService.getActivityLog.mockResolvedValue([{ action: "test" }]);
    const req = createMockReq({ params: { projectId: "p1" }, query: {} });
    const res = createMockRes();
    await getHandler("get", "/projects/:projectId/activity")(req, res);
    expect(mockService.getActivityLog).toHaveBeenCalledWith("p1", 50);
    expect(res._json.logs).toBeDefined();
  });
});

describe("GET /projects/:projectId/business-case", () => {
  it("returns business case", async () => {
    mockService.getBusinessCase.mockResolvedValue("Some business case");
    const req = createMockReq({ params: { projectId: "p1" }, query: {} });
    const res = createMockRes();
    await getHandler("get", "/projects/:projectId/business-case")(req, res);
    expect(res._json.businessCase).toBe("Some business case");
  });
});

describe("GET /projects/:projectId/readme", () => {
  it("returns readme", async () => {
    mockService.getReadme.mockResolvedValue("# README");
    const req = createMockReq({ params: { projectId: "p1" }, query: {} });
    const res = createMockRes();
    await getHandler("get", "/projects/:projectId/readme")(req, res);
    expect(res._json.readme).toBe("# README");
  });
});

describe("POST /business-case/generate", () => {
  it("returns 400 for invalid body", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/business-case/generate")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /specialists/analyze", () => {
  it("returns 400 for invalid body", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/specialists/analyze")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /readme/generate", () => {
  it("returns 400 for invalid body", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/readme/generate")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /discuss", () => {
  it("returns 400 for invalid body", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/discuss")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});
