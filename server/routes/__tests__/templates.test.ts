import { describe, it, expect, vi, beforeEach } from "vitest";

const mockTemplateGalleryService = {
  getTemplates: vi.fn(),
  getCategories: vi.fn(),
  searchTemplates: vi.fn(),
  getTemplate: vi.fn(),
};

const mockCodeScaffoldLibraryService = {
  getAll: vi.fn(),
  getStats: vi.fn(),
  findRelevantScaffolds: vi.fn(),
};

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../services/template-gallery.service", () => ({
  templateGalleryService: mockTemplateGalleryService,
}));
vi.mock("../../services/code-scaffold-library.service", () => ({
  codeScaffoldLibraryService: mockCodeScaffoldLibraryService,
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
  const mod = await import("../templates");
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

describe("GET /", () => {
  it("returns all templates", async () => {
    const templates = [{ id: "t1", name: "Blank" }, { id: "t2", name: "Dashboard" }];
    mockTemplateGalleryService.getTemplates.mockReturnValue(templates);
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/")(req, res);
    expect(res._json).toEqual(templates);
  });

  it("returns 500 when service throws", async () => {
    mockTemplateGalleryService.getTemplates.mockImplementation(() => { throw new Error("service error"); });
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("service error");
  });
});

describe("GET /categories", () => {
  it("returns all categories", async () => {
    const categories = ["web", "mobile", "api"];
    mockTemplateGalleryService.getCategories.mockReturnValue(categories);
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/categories")(req, res);
    expect(res._json).toEqual(categories);
  });

  it("returns 500 when service throws", async () => {
    mockTemplateGalleryService.getCategories.mockImplementation(() => { throw new Error("category error"); });
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/categories")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("category error");
  });
});

describe("GET /search", () => {
  it("searches templates with query", async () => {
    const results = [{ id: "t1", name: "Dashboard" }];
    mockTemplateGalleryService.searchTemplates.mockReturnValue(results);
    const req = createMockReq({ query: { q: "dashboard" } });
    const res = createMockRes();
    await getHandler("get", "/search")(req, res);
    expect(mockTemplateGalleryService.searchTemplates).toHaveBeenCalledWith("dashboard");
    expect(res._json).toEqual(results);
  });

  it("searches with empty query", async () => {
    mockTemplateGalleryService.searchTemplates.mockReturnValue([]);
    const req = createMockReq({ query: {} });
    const res = createMockRes();
    await getHandler("get", "/search")(req, res);
    expect(mockTemplateGalleryService.searchTemplates).toHaveBeenCalledWith("");
  });

  it("returns 500 when service throws", async () => {
    mockTemplateGalleryService.searchTemplates.mockImplementation(() => { throw new Error("search error"); });
    const req = createMockReq({ query: { q: "test" } });
    const res = createMockRes();
    await getHandler("get", "/search")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe("GET /:id", () => {
  it("returns template by id", async () => {
    const template = { id: "t1", name: "Blank", files: [] };
    mockTemplateGalleryService.getTemplate.mockReturnValue(template);
    const req = createMockReq({ params: { id: "t1" } });
    const res = createMockRes();
    await getHandler("get", "/:id")(req, res);
    expect(mockTemplateGalleryService.getTemplate).toHaveBeenCalledWith("t1");
    expect(res._json).toEqual(template);
  });

  it("returns 404 when template not found", async () => {
    mockTemplateGalleryService.getTemplate.mockReturnValue(null);
    const req = createMockReq({ params: { id: "nonexistent" } });
    const res = createMockRes();
    await getHandler("get", "/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res._json.error).toBe("Template not found");
  });

  it("returns 500 when service throws", async () => {
    mockTemplateGalleryService.getTemplate.mockImplementation(() => { throw new Error("get error"); });
    const req = createMockReq({ params: { id: "t1" } });
    const res = createMockRes();
    await getHandler("get", "/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe("GET /scaffolds", () => {
  it("returns scaffold summaries", async () => {
    const scaffolds = [
      { id: "s1", name: "Auth", description: "Auth scaffold", category: "auth", tags: ["auth"], successRate: 0.9, usageCount: 10, files: [] },
    ];
    mockCodeScaffoldLibraryService.getAll.mockReturnValue(scaffolds);
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/scaffolds")(req, res);
    expect(res._json).toEqual([{
      id: "s1",
      name: "Auth",
      description: "Auth scaffold",
      category: "auth",
      tags: ["auth"],
      successRate: 0.9,
      usageCount: 10,
    }]);
  });

  it("returns 500 when service throws", async () => {
    mockCodeScaffoldLibraryService.getAll.mockImplementation(() => { throw new Error("scaffold error"); });
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/scaffolds")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe("GET /scaffolds/stats", () => {
  it("returns scaffold stats", async () => {
    const stats = { total: 5, categories: 3 };
    mockCodeScaffoldLibraryService.getStats.mockReturnValue(stats);
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/scaffolds/stats")(req, res);
    expect(res._json).toEqual(stats);
  });

  it("returns 500 when service throws", async () => {
    mockCodeScaffoldLibraryService.getStats.mockImplementation(() => { throw new Error("stats error"); });
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/scaffolds/stats")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe("GET /scaffolds/match", () => {
  it("returns matching scaffolds for a prompt", async () => {
    const matches = [
      { scaffold: { id: "s1", name: "Auth", category: "auth" }, relevance: 0.85, reason: "matches auth" },
    ];
    mockCodeScaffoldLibraryService.findRelevantScaffolds.mockReturnValue(matches);
    const req = createMockReq({ query: { prompt: "build auth system" } });
    const res = createMockRes();
    await getHandler("get", "/scaffolds/match")(req, res);
    expect(mockCodeScaffoldLibraryService.findRelevantScaffolds).toHaveBeenCalledWith("build auth system");
    expect(res._json).toEqual([{
      id: "s1",
      name: "Auth",
      category: "auth",
      relevance: 0.85,
      reason: "matches auth",
    }]);
  });

  it("returns 400 when prompt is missing", async () => {
    const req = createMockReq({ query: {} });
    const res = createMockRes();
    await getHandler("get", "/scaffolds/match")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("prompt query param required");
  });

  it("returns 500 when service throws", async () => {
    mockCodeScaffoldLibraryService.findRelevantScaffolds.mockImplementation(() => { throw new Error("match error"); });
    const req = createMockReq({ query: { prompt: "test" } });
    const res = createMockRes();
    await getHandler("get", "/scaffolds/match")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});
