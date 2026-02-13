import { describe, it, expect, vi, beforeEach } from "vitest";

const mockStorage = {
  getPromptTemplates: vi.fn(),
  getPromptTemplate: vi.fn(),
  incrementTemplateUsage: vi.fn(),
  getDesignPresets: vi.fn(),
  getDesignPreset: vi.fn(),
  getComponentEntries: vi.fn(),
  getComponentEntry: vi.fn(),
  incrementComponentUsage: vi.fn(),
  forkProject: vi.fn(),
  createShareToken: vi.fn(),
  getShareTokensForProject: vi.fn(),
  revokeShareToken: vi.fn(),
  getShareTokenByToken: vi.fn(),
  getProject: vi.fn(),
  createImportJob: vi.fn(),
  getImportJob: vi.fn(),
};

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../storage", () => ({ storage: mockStorage }));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));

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

describe("GET /templates", () => {
  it("returns all templates", async () => {
    const templates = [
      { id: "t1", name: "Template 1", category: "general", usageCount: 0 },
      { id: "t2", name: "Template 2", category: "code", usageCount: 5 },
    ];
    mockStorage.getPromptTemplates.mockResolvedValue(templates);
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/templates")(req, res);
    expect(mockStorage.getPromptTemplates).toHaveBeenCalledWith(undefined);
    expect(res._json).toEqual(templates);
  });

  it("filters templates by category query param", async () => {
    const templates = [{ id: "t1", name: "Template 1", category: "code", usageCount: 0 }];
    mockStorage.getPromptTemplates.mockResolvedValue(templates);
    const req = createMockReq({ query: { category: "code" } });
    const res = createMockRes();
    await getHandler("get", "/templates")(req, res);
    expect(mockStorage.getPromptTemplates).toHaveBeenCalledWith("code");
    expect(res._json).toEqual(templates);
  });

  it("returns empty array when no templates exist", async () => {
    mockStorage.getPromptTemplates.mockResolvedValue([]);
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/templates")(req, res);
    expect(res._json).toEqual([]);
  });

  it("returns 500 on storage error", async () => {
    mockStorage.getPromptTemplates.mockRejectedValue(new Error("storage error"));
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/templates")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("storage error");
  });
});

describe("GET /templates/:id", () => {
  it("returns a single template by id", async () => {
    const template = { id: "t1", name: "Template 1", category: "general", usageCount: 3 };
    mockStorage.getPromptTemplate.mockResolvedValue(template);
    const req = createMockReq({ params: { id: "t1" } });
    const res = createMockRes();
    await getHandler("get", "/templates/:id")(req, res);
    expect(mockStorage.getPromptTemplate).toHaveBeenCalledWith("t1");
    expect(res._json).toEqual(template);
  });

  it("returns 404 when template not found", async () => {
    mockStorage.getPromptTemplate.mockResolvedValue(null);
    const req = createMockReq({ params: { id: "nonexistent" } });
    const res = createMockRes();
    await getHandler("get", "/templates/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res._json.error).toBe("Template not found");
  });

  it("returns 404 when template is undefined", async () => {
    mockStorage.getPromptTemplate.mockResolvedValue(undefined);
    const req = createMockReq({ params: { id: "missing" } });
    const res = createMockRes();
    await getHandler("get", "/templates/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("returns 500 on storage error", async () => {
    mockStorage.getPromptTemplate.mockRejectedValue(new Error("db failure"));
    const req = createMockReq({ params: { id: "t1" } });
    const res = createMockRes();
    await getHandler("get", "/templates/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("db failure");
  });
});

describe("POST /templates/:id/use", () => {
  it("increments template usage and returns updated template", async () => {
    const template = { id: "t1", name: "Template 1", category: "general", usageCount: 5 };
    mockStorage.getPromptTemplate.mockResolvedValue(template);
    mockStorage.incrementTemplateUsage.mockResolvedValue(undefined);
    const req = createMockReq({ params: { id: "t1" } });
    const res = createMockRes();
    await getHandler("post", "/templates/:id/use")(req, res);
    expect(mockStorage.getPromptTemplate).toHaveBeenCalledWith("t1");
    expect(mockStorage.incrementTemplateUsage).toHaveBeenCalledWith("t1");
    expect(res._json).toEqual({ ...template, usageCount: 6 });
  });

  it("returns 404 when template not found", async () => {
    mockStorage.getPromptTemplate.mockResolvedValue(null);
    const req = createMockReq({ params: { id: "nonexistent" } });
    const res = createMockRes();
    await getHandler("post", "/templates/:id/use")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res._json.error).toBe("Template not found");
    expect(mockStorage.incrementTemplateUsage).not.toHaveBeenCalled();
  });

  it("returns 500 on storage error", async () => {
    mockStorage.getPromptTemplate.mockRejectedValue(new Error("increment error"));
    const req = createMockReq({ params: { id: "t1" } });
    const res = createMockRes();
    await getHandler("post", "/templates/:id/use")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("increment error");
  });

  it("returns 500 when incrementTemplateUsage fails", async () => {
    const template = { id: "t1", name: "Template 1", usageCount: 5 };
    mockStorage.getPromptTemplate.mockResolvedValue(template);
    mockStorage.incrementTemplateUsage.mockRejectedValue(new Error("write error"));
    const req = createMockReq({ params: { id: "t1" } });
    const res = createMockRes();
    await getHandler("post", "/templates/:id/use")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("write error");
  });
});

describe("GET /design-presets", () => {
  it("returns all design presets", async () => {
    const presets = [
      { id: "d1", name: "Preset 1", category: "modern" },
      { id: "d2", name: "Preset 2", category: "classic" },
    ];
    mockStorage.getDesignPresets.mockResolvedValue(presets);
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/design-presets")(req, res);
    expect(mockStorage.getDesignPresets).toHaveBeenCalledWith(undefined);
    expect(res._json).toEqual(presets);
  });

  it("filters design presets by category query param", async () => {
    const presets = [{ id: "d1", name: "Preset 1", category: "modern" }];
    mockStorage.getDesignPresets.mockResolvedValue(presets);
    const req = createMockReq({ query: { category: "modern" } });
    const res = createMockRes();
    await getHandler("get", "/design-presets")(req, res);
    expect(mockStorage.getDesignPresets).toHaveBeenCalledWith("modern");
    expect(res._json).toEqual(presets);
  });

  it("returns empty array when no presets exist", async () => {
    mockStorage.getDesignPresets.mockResolvedValue([]);
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/design-presets")(req, res);
    expect(res._json).toEqual([]);
  });

  it("returns 500 on storage error", async () => {
    mockStorage.getDesignPresets.mockRejectedValue(new Error("preset error"));
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/design-presets")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("preset error");
  });
});

describe("GET /design-presets/:id", () => {
  it("returns a single design preset by id", async () => {
    const preset = { id: "d1", name: "Preset 1", category: "modern" };
    mockStorage.getDesignPreset.mockResolvedValue(preset);
    const req = createMockReq({ params: { id: "d1" } });
    const res = createMockRes();
    await getHandler("get", "/design-presets/:id")(req, res);
    expect(mockStorage.getDesignPreset).toHaveBeenCalledWith("d1");
    expect(res._json).toEqual(preset);
  });

  it("returns 404 when design preset not found", async () => {
    mockStorage.getDesignPreset.mockResolvedValue(null);
    const req = createMockReq({ params: { id: "nonexistent" } });
    const res = createMockRes();
    await getHandler("get", "/design-presets/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res._json.error).toBe("Design preset not found");
  });

  it("returns 404 when design preset is undefined", async () => {
    mockStorage.getDesignPreset.mockResolvedValue(undefined);
    const req = createMockReq({ params: { id: "missing" } });
    const res = createMockRes();
    await getHandler("get", "/design-presets/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("returns 500 on storage error", async () => {
    mockStorage.getDesignPreset.mockRejectedValue(new Error("preset fetch error"));
    const req = createMockReq({ params: { id: "d1" } });
    const res = createMockRes();
    await getHandler("get", "/design-presets/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("preset fetch error");
  });
});

describe("GET /components", () => {
  it("returns all components", async () => {
    const components = [
      { id: "c1", name: "Button", category: "ui", usageCount: 10 },
      { id: "c2", name: "Card", category: "layout", usageCount: 3 },
    ];
    mockStorage.getComponentEntries.mockResolvedValue(components);
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/components")(req, res);
    expect(mockStorage.getComponentEntries).toHaveBeenCalledWith(undefined);
    expect(res._json).toEqual(components);
  });

  it("filters components by category query param", async () => {
    const components = [{ id: "c1", name: "Button", category: "ui", usageCount: 10 }];
    mockStorage.getComponentEntries.mockResolvedValue(components);
    const req = createMockReq({ query: { category: "ui" } });
    const res = createMockRes();
    await getHandler("get", "/components")(req, res);
    expect(mockStorage.getComponentEntries).toHaveBeenCalledWith("ui");
    expect(res._json).toEqual(components);
  });

  it("returns empty array when no components exist", async () => {
    mockStorage.getComponentEntries.mockResolvedValue([]);
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/components")(req, res);
    expect(res._json).toEqual([]);
  });

  it("returns 500 on storage error", async () => {
    mockStorage.getComponentEntries.mockRejectedValue(new Error("component error"));
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/components")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("component error");
  });
});

describe("GET /components/:id", () => {
  it("returns a single component by id", async () => {
    const component = { id: "c1", name: "Button", category: "ui", usageCount: 10 };
    mockStorage.getComponentEntry.mockResolvedValue(component);
    const req = createMockReq({ params: { id: "c1" } });
    const res = createMockRes();
    await getHandler("get", "/components/:id")(req, res);
    expect(mockStorage.getComponentEntry).toHaveBeenCalledWith("c1");
    expect(res._json).toEqual(component);
  });

  it("returns 404 when component not found", async () => {
    mockStorage.getComponentEntry.mockResolvedValue(null);
    const req = createMockReq({ params: { id: "nonexistent" } });
    const res = createMockRes();
    await getHandler("get", "/components/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res._json.error).toBe("Component not found");
  });

  it("returns 404 when component is undefined", async () => {
    mockStorage.getComponentEntry.mockResolvedValue(undefined);
    const req = createMockReq({ params: { id: "missing" } });
    const res = createMockRes();
    await getHandler("get", "/components/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("returns 500 on storage error", async () => {
    mockStorage.getComponentEntry.mockRejectedValue(new Error("component fetch error"));
    const req = createMockReq({ params: { id: "c1" } });
    const res = createMockRes();
    await getHandler("get", "/components/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("component fetch error");
  });
});

describe("POST /components/:id/use", () => {
  it("increments component usage and returns updated component", async () => {
    const component = { id: "c1", name: "Button", category: "ui", usageCount: 10 };
    mockStorage.getComponentEntry.mockResolvedValue(component);
    mockStorage.incrementComponentUsage.mockResolvedValue(undefined);
    const req = createMockReq({ params: { id: "c1" } });
    const res = createMockRes();
    await getHandler("post", "/components/:id/use")(req, res);
    expect(mockStorage.getComponentEntry).toHaveBeenCalledWith("c1");
    expect(mockStorage.incrementComponentUsage).toHaveBeenCalledWith("c1");
    expect(res._json).toEqual({ ...component, usageCount: 11 });
  });

  it("returns 404 when component not found", async () => {
    mockStorage.getComponentEntry.mockResolvedValue(null);
    const req = createMockReq({ params: { id: "nonexistent" } });
    const res = createMockRes();
    await getHandler("post", "/components/:id/use")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res._json.error).toBe("Component not found");
    expect(mockStorage.incrementComponentUsage).not.toHaveBeenCalled();
  });

  it("returns 500 on storage error", async () => {
    mockStorage.getComponentEntry.mockRejectedValue(new Error("component use error"));
    const req = createMockReq({ params: { id: "c1" } });
    const res = createMockRes();
    await getHandler("post", "/components/:id/use")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("component use error");
  });

  it("returns 500 when incrementComponentUsage fails", async () => {
    const component = { id: "c1", name: "Button", usageCount: 10 };
    mockStorage.getComponentEntry.mockResolvedValue(component);
    mockStorage.incrementComponentUsage.mockRejectedValue(new Error("write error"));
    const req = createMockReq({ params: { id: "c1" } });
    const res = createMockRes();
    await getHandler("post", "/components/:id/use")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("write error");
  });
});
