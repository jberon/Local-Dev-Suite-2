import { describe, it, expect, vi, beforeEach } from "vitest";

const mockStorage = {
  forkProject: vi.fn(),
  createShareToken: vi.fn(),
  getShareTokensForProject: vi.fn(),
  revokeShareToken: vi.fn(),
  getShareTokenByToken: vi.fn(),
  getProject: vi.fn(),
  createImportJob: vi.fn(),
  getImportJob: vi.fn(),
  getPromptTemplates: vi.fn(),
  getPromptTemplate: vi.fn(),
  incrementTemplateUsage: vi.fn(),
  getDesignPresets: vi.fn(),
  getDesignPreset: vi.fn(),
  getComponentEntries: vi.fn(),
  getComponentEntry: vi.fn(),
  incrementComponentUsage: vi.fn(),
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

describe("POST /projects/:id/fork", () => {
  it("forks a project with valid name", async () => {
    const forked = { id: "forked-1", name: "My Fork" };
    mockStorage.forkProject.mockResolvedValue(forked);
    const req = createMockReq({ params: { id: "proj-1" }, body: { name: "My Fork" } });
    const res = createMockRes();
    await getHandler("post", "/projects/:id/fork")(req, res);
    expect(mockStorage.forkProject).toHaveBeenCalledWith("proj-1", "My Fork");
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res._json).toEqual(forked);
  });

  it("returns 400 for missing name", async () => {
    const req = createMockReq({ params: { id: "proj-1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/projects/:id/fork")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("Invalid request body");
  });

  it("returns 400 for empty name", async () => {
    const req = createMockReq({ params: { id: "proj-1" }, body: { name: "" } });
    const res = createMockRes();
    await getHandler("post", "/projects/:id/fork")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("Invalid request body");
  });

  it("returns 400 for non-string name", async () => {
    const req = createMockReq({ params: { id: "proj-1" }, body: { name: 123 } });
    const res = createMockRes();
    await getHandler("post", "/projects/:id/fork")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("Invalid request body");
  });

  it("returns 404 when source project not found", async () => {
    mockStorage.forkProject.mockResolvedValue(null);
    const req = createMockReq({ params: { id: "nonexistent" }, body: { name: "Fork" } });
    const res = createMockRes();
    await getHandler("post", "/projects/:id/fork")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res._json.error).toBe("Source project not found");
  });

  it("returns 500 on storage error", async () => {
    mockStorage.forkProject.mockRejectedValue(new Error("fork error"));
    const req = createMockReq({ params: { id: "proj-1" }, body: { name: "Fork" } });
    const res = createMockRes();
    await getHandler("post", "/projects/:id/fork")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("fork error");
  });
});

describe("POST /projects/:id/share", () => {
  it("creates a share token without expiry", async () => {
    const token = { id: "tok-1", token: "abc123", projectId: "proj-1" };
    mockStorage.createShareToken.mockResolvedValue(token);
    const req = createMockReq({ params: { id: "proj-1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/projects/:id/share")(req, res);
    expect(mockStorage.createShareToken).toHaveBeenCalledWith("proj-1", undefined);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res._json).toEqual(token);
  });

  it("creates a share token with expiry", async () => {
    const token = { id: "tok-2", token: "def456", projectId: "proj-1", expiresAt: Date.now() + 3600000 };
    mockStorage.createShareToken.mockResolvedValue(token);
    const req = createMockReq({ params: { id: "proj-1" }, body: { expiresInMs: 3600000 } });
    const res = createMockRes();
    await getHandler("post", "/projects/:id/share")(req, res);
    expect(mockStorage.createShareToken).toHaveBeenCalledWith("proj-1", 3600000);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res._json).toEqual(token);
  });

  it("returns 400 for negative expiresInMs", async () => {
    const req = createMockReq({ params: { id: "proj-1" }, body: { expiresInMs: -1000 } });
    const res = createMockRes();
    await getHandler("post", "/projects/:id/share")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("Invalid request body");
  });

  it("returns 400 for zero expiresInMs", async () => {
    const req = createMockReq({ params: { id: "proj-1" }, body: { expiresInMs: 0 } });
    const res = createMockRes();
    await getHandler("post", "/projects/:id/share")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("Invalid request body");
  });

  it("returns 400 for non-number expiresInMs", async () => {
    const req = createMockReq({ params: { id: "proj-1" }, body: { expiresInMs: "not-a-number" } });
    const res = createMockRes();
    await getHandler("post", "/projects/:id/share")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("Invalid request body");
  });

  it("returns 500 on storage error", async () => {
    mockStorage.createShareToken.mockRejectedValue(new Error("share error"));
    const req = createMockReq({ params: { id: "proj-1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/projects/:id/share")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("share error");
  });
});

describe("GET /projects/:id/share", () => {
  it("returns share tokens for a project", async () => {
    const tokens = [
      { id: "tok-1", token: "abc", projectId: "proj-1" },
      { id: "tok-2", token: "def", projectId: "proj-1" },
    ];
    mockStorage.getShareTokensForProject.mockResolvedValue(tokens);
    const req = createMockReq({ params: { id: "proj-1" } });
    const res = createMockRes();
    await getHandler("get", "/projects/:id/share")(req, res);
    expect(mockStorage.getShareTokensForProject).toHaveBeenCalledWith("proj-1");
    expect(res._json).toEqual(tokens);
  });

  it("returns empty array when no tokens exist", async () => {
    mockStorage.getShareTokensForProject.mockResolvedValue([]);
    const req = createMockReq({ params: { id: "proj-1" } });
    const res = createMockRes();
    await getHandler("get", "/projects/:id/share")(req, res);
    expect(res._json).toEqual([]);
  });

  it("returns 500 on storage error", async () => {
    mockStorage.getShareTokensForProject.mockRejectedValue(new Error("list error"));
    const req = createMockReq({ params: { id: "proj-1" } });
    const res = createMockRes();
    await getHandler("get", "/projects/:id/share")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("list error");
  });
});

describe("DELETE /share/:tokenId", () => {
  it("revokes a share token", async () => {
    mockStorage.revokeShareToken.mockResolvedValue(true);
    const req = createMockReq({ params: { tokenId: "tok-1" } });
    const res = createMockRes();
    await getHandler("delete", "/share/:tokenId")(req, res);
    expect(mockStorage.revokeShareToken).toHaveBeenCalledWith("tok-1");
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res._json).toEqual({ success: true });
  });

  it("returns 404 when token not found", async () => {
    mockStorage.revokeShareToken.mockResolvedValue(false);
    const req = createMockReq({ params: { tokenId: "nonexistent" } });
    const res = createMockRes();
    await getHandler("delete", "/share/:tokenId")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res._json.error).toBe("Share token not found");
  });

  it("returns 404 when revokeShareToken returns null", async () => {
    mockStorage.revokeShareToken.mockResolvedValue(null);
    const req = createMockReq({ params: { tokenId: "nonexistent" } });
    const res = createMockRes();
    await getHandler("delete", "/share/:tokenId")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res._json.error).toBe("Share token not found");
  });

  it("returns 500 on storage error", async () => {
    mockStorage.revokeShareToken.mockRejectedValue(new Error("revoke error"));
    const req = createMockReq({ params: { tokenId: "tok-1" } });
    const res = createMockRes();
    await getHandler("delete", "/share/:tokenId")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("revoke error");
  });
});

describe("GET /shared/:token", () => {
  it("returns project for valid share token", async () => {
    const shareToken = { id: "tok-1", token: "abc123", projectId: "proj-1", expiresAt: null };
    const project = { id: "proj-1", name: "My Project" };
    mockStorage.getShareTokenByToken.mockResolvedValue(shareToken);
    mockStorage.getProject.mockResolvedValue(project);
    const req = createMockReq({ params: { token: "abc123" } });
    const res = createMockRes();
    await getHandler("get", "/shared/:token")(req, res);
    expect(mockStorage.getShareTokenByToken).toHaveBeenCalledWith("abc123");
    expect(mockStorage.getProject).toHaveBeenCalledWith("proj-1");
    expect(res._json).toEqual(project);
  });

  it("returns project for non-expired token", async () => {
    const futureTime = Date.now() + 3600000;
    const shareToken = { id: "tok-1", token: "abc123", projectId: "proj-1", expiresAt: futureTime };
    const project = { id: "proj-1", name: "My Project" };
    mockStorage.getShareTokenByToken.mockResolvedValue(shareToken);
    mockStorage.getProject.mockResolvedValue(project);
    const req = createMockReq({ params: { token: "abc123" } });
    const res = createMockRes();
    await getHandler("get", "/shared/:token")(req, res);
    expect(res._json).toEqual(project);
  });

  it("returns 404 when token not found", async () => {
    mockStorage.getShareTokenByToken.mockResolvedValue(null);
    const req = createMockReq({ params: { token: "nonexistent" } });
    const res = createMockRes();
    await getHandler("get", "/shared/:token")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res._json.error).toBe("Share token not found");
  });

  it("returns 404 when token is expired", async () => {
    const pastTime = Date.now() - 3600000;
    const shareToken = { id: "tok-1", token: "abc123", projectId: "proj-1", expiresAt: pastTime };
    mockStorage.getShareTokenByToken.mockResolvedValue(shareToken);
    const req = createMockReq({ params: { token: "abc123" } });
    const res = createMockRes();
    await getHandler("get", "/shared/:token")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res._json.error).toBe("Share token expired");
    expect(mockStorage.getProject).not.toHaveBeenCalled();
  });

  it("returns 404 when project not found for valid token", async () => {
    const shareToken = { id: "tok-1", token: "abc123", projectId: "proj-deleted", expiresAt: null };
    mockStorage.getShareTokenByToken.mockResolvedValue(shareToken);
    mockStorage.getProject.mockResolvedValue(null);
    const req = createMockReq({ params: { token: "abc123" } });
    const res = createMockRes();
    await getHandler("get", "/shared/:token")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res._json.error).toBe("Project not found");
  });

  it("returns 500 on storage error", async () => {
    mockStorage.getShareTokenByToken.mockRejectedValue(new Error("shared error"));
    const req = createMockReq({ params: { token: "abc123" } });
    const res = createMockRes();
    await getHandler("get", "/shared/:token")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("shared error");
  });
});

describe("POST /import", () => {
  it("creates an import job with valid URL", async () => {
    const job = { id: "job-1", sourceUrl: "https://example.com/repo", status: "pending" };
    mockStorage.createImportJob.mockResolvedValue(job);
    const req = createMockReq({ body: { sourceUrl: "https://example.com/repo" } });
    const res = createMockRes();
    await getHandler("post", "/import")(req, res);
    expect(mockStorage.createImportJob).toHaveBeenCalledWith("https://example.com/repo");
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res._json).toEqual(job);
  });

  it("returns 400 for missing sourceUrl", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/import")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("Invalid request body");
  });

  it("returns 400 for invalid URL format", async () => {
    const req = createMockReq({ body: { sourceUrl: "not-a-url" } });
    const res = createMockRes();
    await getHandler("post", "/import")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("Invalid request body");
  });

  it("returns 400 for empty string URL", async () => {
    const req = createMockReq({ body: { sourceUrl: "" } });
    const res = createMockRes();
    await getHandler("post", "/import")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("Invalid request body");
  });

  it("returns 400 for non-string sourceUrl", async () => {
    const req = createMockReq({ body: { sourceUrl: 12345 } });
    const res = createMockRes();
    await getHandler("post", "/import")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("Invalid request body");
  });

  it("returns 500 on storage error", async () => {
    mockStorage.createImportJob.mockRejectedValue(new Error("import error"));
    const req = createMockReq({ body: { sourceUrl: "https://example.com/repo" } });
    const res = createMockRes();
    await getHandler("post", "/import")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("import error");
  });
});

describe("GET /import/:id", () => {
  it("returns an import job", async () => {
    const job = { id: "job-1", sourceUrl: "https://example.com/repo", status: "completed" };
    mockStorage.getImportJob.mockResolvedValue(job);
    const req = createMockReq({ params: { id: "job-1" } });
    const res = createMockRes();
    await getHandler("get", "/import/:id")(req, res);
    expect(mockStorage.getImportJob).toHaveBeenCalledWith("job-1");
    expect(res._json).toEqual(job);
  });

  it("returns 404 when import job not found", async () => {
    mockStorage.getImportJob.mockResolvedValue(null);
    const req = createMockReq({ params: { id: "nonexistent" } });
    const res = createMockRes();
    await getHandler("get", "/import/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res._json.error).toBe("Import job not found");
  });

  it("returns 500 on storage error", async () => {
    mockStorage.getImportJob.mockRejectedValue(new Error("get job error"));
    const req = createMockReq({ params: { id: "job-1" } });
    const res = createMockRes();
    await getHandler("get", "/import/:id")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("get job error");
  });
});
