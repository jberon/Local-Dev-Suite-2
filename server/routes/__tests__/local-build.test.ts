import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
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
vi.mock("../../services/local-project-builder.service", () => ({
  localProjectBuilder: {
    buildAndRun: vi.fn(),
    getStatus: vi.fn(),
    stopProject: vi.fn(),
    getAllRunningProjects: vi.fn(() => []),
    on: vi.fn(),
    off: vi.fn(),
  },
}));
vi.mock("../../services/project-template.service", () => ({
  projectTemplateService: {
    generateProjectScaffold: vi.fn((name: string, files: any[]) => files),
  },
}));
vi.mock("../../storage", () => ({
  storage: {
    getProject: vi.fn(),
  },
}));

import { localProjectBuilder } from "../../services/local-project-builder.service";
import { storage } from "../../storage";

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
  const mod = await import("../local-build");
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

describe("POST /:projectId/build", () => {
  it("builds and returns success", async () => {
    (storage.getProject as any).mockResolvedValue({
      name: "MyProject",
      generatedFiles: [{ path: "index.ts", content: "console.log('hi')" }],
    });
    (localProjectBuilder.buildAndRun as any).mockResolvedValue({
      port: 3001,
      projectPath: "/tmp/proj",
    });
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("post", "/:projectId/build")(req, res);
    expect(res._json.success).toBe(true);
    expect(res._json.port).toBe(3001);
  });

  it("returns 404 when project not found", async () => {
    (storage.getProject as any).mockResolvedValue(null);
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("post", "/:projectId/build")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("returns 400 when no files", async () => {
    (storage.getProject as any).mockResolvedValue({
      name: "MyProject",
      generatedFiles: [],
    });
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("post", "/:projectId/build")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 500 when build fails", async () => {
    (storage.getProject as any).mockResolvedValue({
      name: "MyProject",
      generatedFiles: [{ path: "index.ts", content: "code" }],
    });
    (localProjectBuilder.buildAndRun as any).mockRejectedValue(new Error("Build error"));
    (localProjectBuilder.getStatus as any).mockReturnValue({ logs: ["err"] });
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("post", "/:projectId/build")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("Build failed");
  });
});

describe("GET /:projectId/build-status", () => {
  it("returns status when available", async () => {
    (localProjectBuilder.getStatus as any).mockReturnValue({ status: "running", logs: [] });
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("get", "/:projectId/build-status")(req, res);
    expect(res._json.status).toBe("running");
  });

  it("returns idle when no status", async () => {
    (localProjectBuilder.getStatus as any).mockReturnValue(null);
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("get", "/:projectId/build-status")(req, res);
    expect(res._json.status).toBe("idle");
  });
});

describe("POST /:projectId/stop-build", () => {
  it("stops the build", async () => {
    (localProjectBuilder.stopProject as any).mockResolvedValue(undefined);
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("post", "/:projectId/stop-build")(req, res);
    expect(res._json.success).toBe(true);
  });
});

describe("GET /:projectId/build-logs", () => {
  it("returns logs", async () => {
    (localProjectBuilder.getStatus as any).mockReturnValue({ logs: ["log1"] });
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("get", "/:projectId/build-logs")(req, res);
    expect(res._json.logs).toEqual(["log1"]);
  });

  it("returns empty logs when no status", async () => {
    (localProjectBuilder.getStatus as any).mockReturnValue(null);
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("get", "/:projectId/build-logs")(req, res);
    expect(res._json.logs).toEqual([]);
  });
});

describe("GET /running", () => {
  it("returns running projects", async () => {
    (localProjectBuilder.getAllRunningProjects as any).mockReturnValue([{ id: "p1" }]);
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/running")(req, res);
    expect(res._json.projects).toHaveLength(1);
  });
});
