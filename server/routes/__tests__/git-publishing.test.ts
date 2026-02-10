import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));
vi.mock("../../services/git-publishing.service", () => ({
  gitPublishingService: {
    validateToken: vi.fn(),
    listRepos: vi.fn(),
    createRepo: vi.fn(),
    pushFiles: vi.fn(),
    setConfig: vi.fn(),
    getConfig: vi.fn(),
  },
}));
vi.mock("../../services/file-storage.service", () => ({
  fileStorageService: {
    listFiles: vi.fn(),
  },
}));

import { gitPublishingService } from "../../services/git-publishing.service";
import { fileStorageService } from "../../services/file-storage.service";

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
  const mod = await import("../git-publishing");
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

describe("POST /validate-token", () => {
  it("validates a token successfully", async () => {
    (gitPublishingService.validateToken as any).mockResolvedValue({ valid: true, username: "user1" });
    const req = createMockReq({
      body: { provider: "github", token: "ghp_abc123" },
    });
    const res = createMockRes();
    await getHandler("post", "/validate-token")(req, res);
    expect(res._json.valid).toBe(true);
  });

  it("returns 400 when token missing", async () => {
    const req = createMockReq({
      body: { provider: "github" },
    });
    const res = createMockRes();
    await getHandler("post", "/validate-token")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 400 for invalid provider", async () => {
    const req = createMockReq({
      body: { provider: "invalid", token: "abc" },
    });
    const res = createMockRes();
    await getHandler("post", "/validate-token")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /repos", () => {
  it("lists repos", async () => {
    (gitPublishingService.listRepos as any).mockResolvedValue([{ name: "repo1" }]);
    const req = createMockReq({
      body: { provider: "github", token: "ghp_abc" },
    });
    const res = createMockRes();
    await getHandler("post", "/repos")(req, res);
    expect(res._json.repos).toHaveLength(1);
  });

  it("returns 400 when token missing", async () => {
    const req = createMockReq({
      body: { provider: "github" },
    });
    const res = createMockRes();
    await getHandler("post", "/repos")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /create-repo", () => {
  it("creates a repo", async () => {
    (gitPublishingService.createRepo as any).mockResolvedValue({ name: "new-repo", url: "https://github.com/user/new-repo" });
    const req = createMockReq({
      body: { provider: "github", token: "ghp_abc", name: "new-repo" },
    });
    const res = createMockRes();
    await getHandler("post", "/create-repo")(req, res);
    expect(res._json.repo.name).toBe("new-repo");
  });

  it("returns 400 when token or name missing", async () => {
    const req = createMockReq({
      body: { provider: "github" },
    });
    const res = createMockRes();
    await getHandler("post", "/create-repo")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 500 when repo creation fails", async () => {
    (gitPublishingService.createRepo as any).mockResolvedValue(null);
    const req = createMockReq({
      body: { provider: "github", token: "ghp_abc", name: "new-repo" },
    });
    const res = createMockRes();
    await getHandler("post", "/create-repo")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe("POST /push", () => {
  it("pushes files to repo", async () => {
    (fileStorageService.listFiles as any).mockResolvedValue([
      { path: "/src/index.ts", content: "code" },
    ]);
    (gitPublishingService.pushFiles as any).mockResolvedValue({ success: true, sha: "abc123" });
    const req = createMockReq({
      body: {
        provider: "github",
        token: "ghp_abc",
        owner: "user",
        repo: "my-repo",
        projectId: "p1",
      },
    });
    const res = createMockRes();
    await getHandler("post", "/push")(req, res);
    expect(res._json.success).toBe(true);
  });

  it("returns 400 when required fields missing", async () => {
    const req = createMockReq({
      body: { provider: "github", token: "ghp_abc" },
    });
    const res = createMockRes();
    await getHandler("post", "/push")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 400 when no files found", async () => {
    (fileStorageService.listFiles as any).mockResolvedValue([]);
    const req = createMockReq({
      body: {
        provider: "github",
        token: "ghp_abc",
        owner: "user",
        repo: "my-repo",
        projectId: "p1",
      },
    });
    const res = createMockRes();
    await getHandler("post", "/push")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 500 on push error", async () => {
    (fileStorageService.listFiles as any).mockResolvedValue([
      { path: "index.ts", content: "code" },
    ]);
    (gitPublishingService.pushFiles as any).mockRejectedValue(new Error("Push failed"));
    const req = createMockReq({
      body: {
        provider: "github",
        token: "ghp_abc",
        owner: "user",
        repo: "my-repo",
        projectId: "p1",
      },
    });
    const res = createMockRes();
    await getHandler("post", "/push")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe("POST /config", () => {
  it("sets config", async () => {
    const req = createMockReq({
      body: { projectId: "p1", config: { provider: "github" } },
    });
    const res = createMockRes();
    await getHandler("post", "/config")(req, res);
    expect(gitPublishingService.setConfig).toHaveBeenCalledWith("p1", { provider: "github" });
    expect(res._json.success).toBe(true);
  });

  it("returns 400 when fields missing", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/config")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("GET /config/:projectId", () => {
  it("returns config", async () => {
    (gitPublishingService.getConfig as any).mockReturnValue({ provider: "github" });
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("get", "/config/:projectId")(req, res);
    expect(res._json.config.provider).toBe("github");
  });

  it("returns null when no config", async () => {
    (gitPublishingService.getConfig as any).mockReturnValue(null);
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("get", "/config/:projectId")(req, res);
    expect(res._json.config).toBeNull();
  });
});
