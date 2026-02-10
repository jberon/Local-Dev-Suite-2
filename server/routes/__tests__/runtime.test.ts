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
vi.mock("../../services/runtime-execution.service", () => ({
  runtimeExecutionService: {
    reportError: vi.fn(() => ({ id: "err-1" })),
    getErrors: vi.fn(() => []),
    markErrorHandled: vi.fn(),
    reportLog: vi.fn(() => ({ id: "log-1" })),
    getLogs: vi.fn(() => []),
    getSessionStats: vi.fn(() => ({ errors: 0, logs: 0 })),
    startSession: vi.fn(() => ({ id: "session-1" })),
    stopSession: vi.fn(),
    clearSession: vi.fn(),
    startAutofix: vi.fn(() => ({ sessionId: "af-1", errorsToFix: 3 })),
    analyzeUi: vi.fn(() => ({ issues: [] })),
    getDependencyGraph: vi.fn(() => ({ nodes: [], edges: [] })),
    getChangeImpact: vi.fn(() => ({ affected: [] })),
    autoHeal: vi.fn(),
    generateTestSuite: vi.fn(() => ({ suiteId: "ts-1", tests: [] })),
    recordTestResults: vi.fn(() => ({ success: true })),
    analyzeComplexity: vi.fn(() => ({ complexity: "medium" })),
    detectEnv: vi.fn(() => ({ env: "node" })),
    buildDependencyGraph: vi.fn(() => ({ nodes: [] })),
    getDependencyContext: vi.fn(() => ({ context: "" })),
    getProjectState: vi.fn(() => ({ state: "idle" })),
    handleProjectStateAction: vi.fn(() => ({ success: true, data: {} })),
    runHealthCheck: vi.fn(() => ({ healthy: true })),
    generateFeatureManifest: vi.fn(() => ({ features: [] })),
    getFeatureManifest: vi.fn(() => ({ features: [] })),
    markFeaturesByCode: vi.fn(() => ({ marked: 0 })),
    createBuildPipeline: vi.fn(() => ({ pipelineId: "pip-1" })),
    getPipelineProgress: vi.fn(() => ({ exists: true, progress: 50 })),
    getNextPipelineStep: vi.fn(() => ({ step: "step-1" })),
    completePipelineStep: vi.fn(() => ({ status: "completed" })),
    failPipelineStep: vi.fn(() => ({ status: "failed" })),
    reduceContext: vi.fn(() => ({ reduced: true })),
    getHooks: vi.fn(() => []),
    addHook: vi.fn(() => ({ id: "hook-1" })),
    removeHook: vi.fn(() => true),
    toggleHook: vi.fn(() => true),
    fireHooks: vi.fn(() => ({ fired: 1 })),
    getHookHistory: vi.fn(() => []),
    getActivePipeline: vi.fn(() => null),
    getModelStats: vi.fn(() => ({ models: [] })),
  },
}));

import { runtimeExecutionService } from "../../services/runtime-execution.service";

function createMockReq(overrides: any = {}): any {
  return { query: {}, params: {}, body: {}, ...overrides };
}

function createMockRes(): any {
  const res: any = { statusCode: 200, _json: null, headersSent: false };
  res.status = vi.fn((code: number) => { res.statusCode = code; return res; });
  res.json = vi.fn((data: any) => { res._json = data; return res; });
  res.setHeader = vi.fn(() => res);
  res.write = vi.fn();
  res.end = vi.fn();
  return res;
}

let router: any;

beforeEach(async () => {
  vi.clearAllMocks();
  const mod = await import("../runtime");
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

describe("POST /errors", () => {
  it("reports an error", async () => {
    const req = createMockReq({
      body: { projectId: "p1", message: "Something broke" },
    });
    const res = createMockRes();
    await getHandler("post", "/errors")(req, res);
    expect(res._json.success).toBe(true);
    expect(res._json.error.id).toBe("err-1");
  });

  it("returns 400 for invalid body", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/errors")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("GET /errors/:projectId", () => {
  it("returns errors for project", async () => {
    const req = createMockReq({ params: { projectId: "p1" }, query: {} });
    const res = createMockRes();
    await getHandler("get", "/errors/:projectId")(req, res);
    expect(res._json.success).toBe(true);
    expect(res._json.count).toBe(0);
  });
});

describe("POST /errors/:projectId/:errorId/handled", () => {
  it("marks error as handled", async () => {
    const req = createMockReq({ params: { projectId: "p1", errorId: "e1" } });
    const res = createMockRes();
    await getHandler("post", "/errors/:projectId/:errorId/handled")(req, res);
    expect(runtimeExecutionService.markErrorHandled).toHaveBeenCalledWith("p1", "e1");
    expect(res._json.success).toBe(true);
  });
});

describe("POST /logs", () => {
  it("reports a log", async () => {
    const req = createMockReq({
      body: { projectId: "p1", message: "Info message" },
    });
    const res = createMockRes();
    await getHandler("post", "/logs")(req, res);
    expect(res._json.success).toBe(true);
    expect(res._json.log.id).toBe("log-1");
  });

  it("returns 400 for invalid body", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/logs")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("GET /logs/:projectId", () => {
  it("returns logs for project", async () => {
    const req = createMockReq({ params: { projectId: "p1" }, query: {} });
    const res = createMockRes();
    await getHandler("get", "/logs/:projectId")(req, res);
    expect(res._json.success).toBe(true);
  });
});

describe("GET /stats/:projectId", () => {
  it("returns session stats", async () => {
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("get", "/stats/:projectId")(req, res);
    expect(res._json.success).toBe(true);
    expect(res._json.stats).toBeDefined();
  });
});

describe("POST /session/:projectId/start", () => {
  it("starts a session", async () => {
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("post", "/session/:projectId/start")(req, res);
    expect(res._json.success).toBe(true);
    expect(res._json.session.id).toBe("session-1");
  });
});

describe("POST /session/:projectId/stop", () => {
  it("stops a session", async () => {
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("post", "/session/:projectId/stop")(req, res);
    expect(runtimeExecutionService.stopSession).toHaveBeenCalledWith("p1");
    expect(res._json.success).toBe(true);
  });
});

describe("POST /session/:projectId/clear", () => {
  it("clears a session", async () => {
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("post", "/session/:projectId/clear")(req, res);
    expect(runtimeExecutionService.clearSession).toHaveBeenCalledWith("p1");
  });
});

describe("POST /autofix/:projectId", () => {
  it("starts autofix", async () => {
    const req = createMockReq({ params: { projectId: "p1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/autofix/:projectId")(req, res);
    expect(res._json.success).toBe(true);
    expect(res._json.errorsToFix).toBe(3);
  });

  it("returns no-errors message", async () => {
    (runtimeExecutionService.startAutofix as any).mockResolvedValue({ noErrors: true });
    const req = createMockReq({ params: { projectId: "p1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/autofix/:projectId")(req, res);
    expect(res._json.fixed).toBe(0);
  });
});

describe("POST /analyze-ui/:projectId", () => {
  it("analyzes ui", async () => {
    const req = createMockReq({
      params: { projectId: "p1" },
      body: { files: [{ path: "a.tsx" }] },
    });
    const res = createMockRes();
    await getHandler("post", "/analyze-ui/:projectId")(req, res);
    expect(res._json.success).toBe(true);
  });

  it("returns 400 for invalid body", async () => {
    const req = createMockReq({ params: { projectId: "p1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/analyze-ui/:projectId")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /impact/:projectId", () => {
  it("returns impact analysis", async () => {
    const req = createMockReq({
      params: { projectId: "p1" },
      body: { filePath: "src/app.ts" },
    });
    const res = createMockRes();
    await getHandler("post", "/impact/:projectId")(req, res);
    expect(res._json.success).toBe(true);
  });

  it("returns 400 for invalid body", async () => {
    const req = createMockReq({ params: { projectId: "p1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/impact/:projectId")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /test-suite/:projectId", () => {
  it("generates test suite", async () => {
    const req = createMockReq({
      params: { projectId: "p1" },
      body: { code: "function add() {}" },
    });
    const res = createMockRes();
    await getHandler("post", "/test-suite/:projectId")(req, res);
    expect(runtimeExecutionService.generateTestSuite).toHaveBeenCalled();
  });

  it("returns 400 when code missing", async () => {
    const req = createMockReq({ params: { projectId: "p1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/test-suite/:projectId")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /test-results/:projectId", () => {
  it("records test results", async () => {
    const req = createMockReq({
      params: { projectId: "p1" },
      body: { suiteId: "s1", results: [{ passed: true }] },
    });
    const res = createMockRes();
    await getHandler("post", "/test-results/:projectId")(req, res);
    expect(runtimeExecutionService.recordTestResults).toHaveBeenCalled();
  });

  it("returns 400 when fields missing", async () => {
    const req = createMockReq({ params: { projectId: "p1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/test-results/:projectId")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /sequential-build/:projectId", () => {
  it("creates build pipeline", async () => {
    const req = createMockReq({
      params: { projectId: "p1" },
      body: { prompt: "build", steps: ["step1"] },
    });
    const res = createMockRes();
    await getHandler("post", "/sequential-build/:projectId")(req, res);
    expect(runtimeExecutionService.createBuildPipeline).toHaveBeenCalled();
  });

  it("returns 400 when fields missing", async () => {
    const req = createMockReq({ params: { projectId: "p1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/sequential-build/:projectId")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /sequential-build/:pipelineId/complete", () => {
  it("completes a pipeline step", async () => {
    const req = createMockReq({
      params: { pipelineId: "pip-1" },
      body: { stepId: "s1", code: "done" },
    });
    const res = createMockRes();
    await getHandler("post", "/sequential-build/:pipelineId/complete")(req, res);
    expect(runtimeExecutionService.completePipelineStep).toHaveBeenCalled();
  });

  it("returns 404 when pipeline not found", async () => {
    (runtimeExecutionService.completePipelineStep as any).mockReturnValue(null);
    const req = createMockReq({
      params: { pipelineId: "pip-1" },
      body: { stepId: "s1", code: "done" },
    });
    const res = createMockRes();
    await getHandler("post", "/sequential-build/:pipelineId/complete")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});

describe("POST /hooks/:projectId", () => {
  it("adds a hook", async () => {
    const req = createMockReq({
      params: { projectId: "p1" },
      body: { event: "build:complete", action: "notify" },
    });
    const res = createMockRes();
    await getHandler("post", "/hooks/:projectId")(req, res);
    expect(res._json.id).toBe("hook-1");
  });

  it("returns 400 when fields missing", async () => {
    const req = createMockReq({ params: { projectId: "p1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/hooks/:projectId")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /hooks/:projectId/toggle", () => {
  it("toggles a hook", async () => {
    const req = createMockReq({
      params: { projectId: "p1" },
      body: { hookId: "h1", enabled: false },
    });
    const res = createMockRes();
    await getHandler("post", "/hooks/:projectId/toggle")(req, res);
    expect(runtimeExecutionService.toggleHook).toHaveBeenCalledWith("p1", "h1", false);
  });

  it("returns 400 when fields missing", async () => {
    const req = createMockReq({ params: { projectId: "p1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/hooks/:projectId/toggle")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /hooks/:projectId/fire", () => {
  it("fires hooks", async () => {
    const req = createMockReq({
      params: { projectId: "p1" },
      body: { event: "build:complete" },
    });
    const res = createMockRes();
    await getHandler("post", "/hooks/:projectId/fire")(req, res);
    expect(runtimeExecutionService.fireHooks).toHaveBeenCalled();
  });

  it("returns 400 when event missing", async () => {
    const req = createMockReq({ params: { projectId: "p1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/hooks/:projectId/fire")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("GET /model-stats", () => {
  it("returns model stats", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/model-stats")(req, res);
    expect(runtimeExecutionService.getModelStats).toHaveBeenCalled();
  });
});

describe("POST /health-check/:projectId", () => {
  it("runs health check", async () => {
    const req = createMockReq({
      params: { projectId: "p1" },
      body: { code: "const x = 1;" },
    });
    const res = createMockRes();
    await getHandler("post", "/health-check/:projectId")(req, res);
    expect(runtimeExecutionService.runHealthCheck).toHaveBeenCalled();
  });

  it("returns 400 when code missing", async () => {
    const req = createMockReq({ params: { projectId: "p1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/health-check/:projectId")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /context-reduce/:projectId", () => {
  it("reduces context", async () => {
    const req = createMockReq({
      params: { projectId: "p1" },
      body: { targetFile: "a.ts", userMessage: "fix", relatedFiles: ["b.ts"] },
    });
    const res = createMockRes();
    await getHandler("post", "/context-reduce/:projectId")(req, res);
    expect(runtimeExecutionService.reduceContext).toHaveBeenCalled();
  });

  it("returns 400 when fields missing", async () => {
    const req = createMockReq({ params: { projectId: "p1" }, body: {} });
    const res = createMockRes();
    await getHandler("post", "/context-reduce/:projectId")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /project-state/:projectId", () => {
  it("handles project state action", async () => {
    const req = createMockReq({
      params: { projectId: "p1" },
      body: { action: "save" },
    });
    const res = createMockRes();
    await getHandler("post", "/project-state/:projectId")(req, res);
    expect(runtimeExecutionService.handleProjectStateAction).toHaveBeenCalled();
  });

  it("returns 400 when action fails", async () => {
    (runtimeExecutionService.handleProjectStateAction as any).mockReturnValue({
      success: false,
      error: "Invalid action",
    });
    const req = createMockReq({
      params: { projectId: "p1" },
      body: { action: "invalid" },
    });
    const res = createMockRes();
    await getHandler("post", "/project-state/:projectId")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});
