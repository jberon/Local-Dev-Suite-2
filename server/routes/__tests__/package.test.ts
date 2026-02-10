import { describe, it, expect, vi, beforeEach } from "vitest";

const mockStorage = {
  getProject: vi.fn(),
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

const mockAppend = vi.fn();
const mockPipe = vi.fn();
const mockFinalize = vi.fn().mockResolvedValue(undefined);

vi.mock("archiver", () => ({
  default: vi.fn(() => ({
    append: mockAppend,
    pipe: mockPipe,
    finalize: mockFinalize,
  })),
}));

function createMockReq(overrides: any = {}): any {
  return { query: {}, params: {}, body: {}, ...overrides };
}

function createMockRes(): any {
  const res: any = {
    statusCode: 200,
    _json: null,
    _headers: {} as Record<string, string>,
    headersSent: false,
  };
  res.status = vi.fn((code: number) => {
    res.statusCode = code;
    return res;
  });
  res.json = vi.fn((data: any) => {
    res._json = data;
    return res;
  });
  res.setHeader = vi.fn((k: string, v: string) => {
    res._headers[k] = v;
    return res;
  });
  return res;
}

let router: any;

beforeEach(async () => {
  vi.clearAllMocks();
  const mod = await import("../package");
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

describe("POST /:id/package", () => {
  const handler = () => getHandler("post", "/:id/package");

  it("returns 400 for invalid request body", async () => {
    const req = createMockReq({ params: { id: "p1" }, body: { format: "tar" } });
    const res = createMockRes();
    await handler()(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("Invalid request");
  });

  it("returns 404 when project not found", async () => {
    mockStorage.getProject.mockResolvedValue(undefined);
    const req = createMockReq({ params: { id: "missing" }, body: {} });
    const res = createMockRes();
    await handler()(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res._json.error).toBe("Project not found");
  });

  it("returns 400 when project has no files", async () => {
    mockStorage.getProject.mockResolvedValue({
      name: "TestProject",
      generatedFiles: [],
    });
    const req = createMockReq({ params: { id: "p1" }, body: {} });
    const res = createMockRes();
    await handler()(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res._json.error).toBe("No files to package");
  });

  it("creates zip archive with project files", async () => {
    mockStorage.getProject.mockResolvedValue({
      name: "My App",
      generatedFiles: [
        { path: "src/index.ts", content: "console.log('hi');" },
      ],
    });
    const req = createMockReq({ params: { id: "p1" }, body: {} });
    const res = createMockRes();
    await handler()(req, res);
    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "application/zip");
    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Disposition",
      expect.stringContaining("my_app-project.zip")
    );
    expect(mockPipe).toHaveBeenCalledWith(res);
    expect(mockFinalize).toHaveBeenCalled();
  });

  it("includes project files in archive", async () => {
    mockStorage.getProject.mockResolvedValue({
      name: "Test",
      generatedFiles: [
        { path: "src/app.ts", content: "export default {};" },
        { path: "package.json", content: "{}" },
      ],
    });
    const req = createMockReq({ params: { id: "p1" }, body: {} });
    const res = createMockRes();
    await handler()(req, res);
    expect(mockAppend).toHaveBeenCalledWith("export default {};", { name: "src/app.ts" });
    expect(mockAppend).toHaveBeenCalledWith("{}", { name: "package.json" });
  });

  it("includes Dockerfile when includeDocker is true (default)", async () => {
    mockStorage.getProject.mockResolvedValue({
      name: "Test",
      generatedFiles: [{ path: "index.ts", content: "x" }],
    });
    const req = createMockReq({ params: { id: "p1" }, body: {} });
    const res = createMockRes();
    await handler()(req, res);
    const dockerCall = mockAppend.mock.calls.find(
      (c: any[]) => c[1]?.name === "Dockerfile"
    );
    expect(dockerCall).toBeDefined();
    expect(dockerCall![0]).toContain("FROM node:18-alpine");
  });

  it("includes docker-compose.yml for full-stack projects", async () => {
    mockStorage.getProject.mockResolvedValue({
      name: "FullStack",
      generatedFiles: [{ path: "server/routes/api.ts", content: "api" }],
    });
    const req = createMockReq({ params: { id: "p1" }, body: {} });
    const res = createMockRes();
    await handler()(req, res);
    const composeCall = mockAppend.mock.calls.find(
      (c: any[]) => c[1]?.name === "docker-compose.yml"
    );
    expect(composeCall).toBeDefined();
  });

  it("does not include docker-compose.yml for frontend-only projects", async () => {
    mockStorage.getProject.mockResolvedValue({
      name: "Frontend",
      generatedFiles: [{ path: "src/App.tsx", content: "jsx" }],
    });
    const req = createMockReq({ params: { id: "p1" }, body: {} });
    const res = createMockRes();
    await handler()(req, res);
    const composeCall = mockAppend.mock.calls.find(
      (c: any[]) => c[1]?.name === "docker-compose.yml"
    );
    expect(composeCall).toBeUndefined();
  });

  it("includes .env.example when includeEnvTemplate is true (default)", async () => {
    mockStorage.getProject.mockResolvedValue({
      name: "Test",
      generatedFiles: [{ path: "index.ts", content: "x" }],
    });
    const req = createMockReq({ params: { id: "p1" }, body: {} });
    const res = createMockRes();
    await handler()(req, res);
    const envCall = mockAppend.mock.calls.find(
      (c: any[]) => c[1]?.name === ".env.example"
    );
    expect(envCall).toBeDefined();
  });

  it("includes CI/CD config when includeCICD is true", async () => {
    mockStorage.getProject.mockResolvedValue({
      name: "Test",
      generatedFiles: [{ path: "index.ts", content: "x" }],
    });
    const req = createMockReq({
      params: { id: "p1" },
      body: { includeCICD: true },
    });
    const res = createMockRes();
    await handler()(req, res);
    const ciCall = mockAppend.mock.calls.find(
      (c: any[]) => c[1]?.name === ".github/workflows/ci.yml"
    );
    expect(ciCall).toBeDefined();
  });

  it("always includes README.md", async () => {
    mockStorage.getProject.mockResolvedValue({
      name: "Test",
      generatedFiles: [{ path: "index.ts", content: "x" }],
    });
    const req = createMockReq({ params: { id: "p1" }, body: {} });
    const res = createMockRes();
    await handler()(req, res);
    const readmeCall = mockAppend.mock.calls.find(
      (c: any[]) => c[1]?.name === "README.md"
    );
    expect(readmeCall).toBeDefined();
    expect(readmeCall![0]).toContain("# Test");
  });

  it("sanitizes paths with traversal attacks", async () => {
    mockStorage.getProject.mockResolvedValue({
      name: "Test",
      generatedFiles: [
        { path: "../../../etc/passwd", content: "malicious" },
        { path: "valid.ts", content: "ok" },
      ],
    });
    const req = createMockReq({ params: { id: "p1" }, body: {} });
    const res = createMockRes();
    await handler()(req, res);
    const traversalCall = mockAppend.mock.calls.find(
      (c: any[]) => c[0] === "malicious"
    );
    expect(traversalCall).toBeUndefined();
  });

  it("handles errors when headers not sent", async () => {
    mockStorage.getProject.mockRejectedValue(new Error("DB error"));
    const req = createMockReq({ params: { id: "p1" }, body: {} });
    const res = createMockRes();
    await handler()(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res._json.error).toBe("DB error");
  });

  it("does not send error response if headers already sent", async () => {
    mockStorage.getProject.mockRejectedValue(new Error("Late error"));
    const req = createMockReq({ params: { id: "p1" }, body: {} });
    const res = createMockRes();
    res.headersSent = true;
    await handler()(req, res);
    expect(res.status).not.toHaveBeenCalled();
  });
});
