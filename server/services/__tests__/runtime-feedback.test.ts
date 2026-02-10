import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { runtimeFeedbackService } from "../runtime-feedback.service";

describe("RuntimeFeedbackService", () => {
  const PROJECT_ID = "test-project";

  beforeEach(() => {
    vi.clearAllMocks();
    runtimeFeedbackService.removeAllListeners();
    runtimeFeedbackService.on("error", () => {});
    runtimeFeedbackService.clearSession(PROJECT_ID);
  });

  it("should return a valid instance", () => {
    expect(runtimeFeedbackService).toBeDefined();
  });

  it("should start a session", () => {
    const session = runtimeFeedbackService.startSession(PROJECT_ID);

    expect(session).toBeDefined();
    expect(session.projectId).toBe(PROJECT_ID);
    expect(session.status).toBe("active");
    expect(session.errors).toEqual([]);
    expect(session.logs).toEqual([]);
  });

  it("should return existing active session", () => {
    const session1 = runtimeFeedbackService.startSession(PROJECT_ID);
    const session2 = runtimeFeedbackService.startSession(PROJECT_ID);

    expect(session1.id).toBe(session2.id);
  });

  it("should report a syntax error", () => {
    runtimeFeedbackService.startSession(PROJECT_ID);

    const error = runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "SyntaxError: Unexpected token '<'",
      source: "browser",
    });

    expect(error.type).toBe("syntax_error");
    expect(error.severity).toBe("error");
    expect(error.handled).toBe(false);
    expect(error.fixAttempted).toBe(false);
    expect(error.projectId).toBe(PROJECT_ID);
  });

  it("should report a reference error with suggestion", () => {
    const error = runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "myVar is not defined",
      source: "browser",
    });

    expect(error.type).toBe("reference_error");
    expect(error.suggestion).toContain("myVar");
  });

  it("should report a type error", () => {
    const error = runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "TypeError: Cannot read property 'name' of undefined",
      source: "server",
    });

    expect(error.type).toBe("type_error");
  });

  it("should report a network error", () => {
    const error = runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "Failed to fetch /api/data",
      source: "browser",
    });

    expect(error.type).toBe("network_error");
  });

  it("should report a hydration error as warning", () => {
    const error = runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "Hydration failed: Text content does not match",
      source: "browser",
    });

    expect(error.type).toBe("hydration_error");
    expect(error.severity).toBe("warning");
  });

  it("should report an import error with module info", () => {
    const error = runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "Cannot find module 'lodash'",
      source: "build",
    });

    expect(error.type).toBe("import_error");
    expect(error.metadata?.missingModule).toBe("lodash");
  });

  it("should classify unknown errors", () => {
    const error = runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "Something completely unknown happened",
      source: "server",
    });

    expect(error.type).toBe("unknown");
  });

  it("should auto-create session on reportError if none exists", () => {
    const newProject = "auto-session-project";
    const error = runtimeFeedbackService.reportError(newProject, {
      message: "SyntaxError: oops",
      source: "browser",
    });

    expect(error.projectId).toBe(newProject);
    const stats = runtimeFeedbackService.getSessionStats(newProject);
    expect(stats).not.toBeNull();
  });

  it("should report a log", () => {
    runtimeFeedbackService.startSession(PROJECT_ID);

    const log = runtimeFeedbackService.reportLog(PROJECT_ID, {
      level: "info",
      message: "Server started",
      source: "server",
    });

    expect(log).toBeDefined();
    expect(log.level).toBe("info");
    expect(log.message).toBe("Server started");
    expect(log.projectId).toBe(PROJECT_ID);
  });

  it("should auto-create session on reportLog if none exists", () => {
    const log = runtimeFeedbackService.reportLog("new-project-log", {
      level: "warn",
      message: "Warning msg",
      source: "browser",
    });

    expect(log.projectId).toBe("new-project-log");
  });

  it("should get unhandled errors", () => {
    runtimeFeedbackService.startSession(PROJECT_ID);
    runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "SyntaxError: oops",
      source: "browser",
    });

    const unhandled = runtimeFeedbackService.getUnhandledErrors(PROJECT_ID);
    expect(unhandled.length).toBeGreaterThanOrEqual(1);
  });

  it("should return empty for nonexistent project unhandled errors", () => {
    const unhandled = runtimeFeedbackService.getUnhandledErrors("nonexistent");
    expect(unhandled).toEqual([]);
  });

  it("should get recent errors", () => {
    runtimeFeedbackService.startSession(PROJECT_ID);
    runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "Error 1",
      source: "browser",
    });
    runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "Error 2",
      source: "server",
    });

    const recent = runtimeFeedbackService.getRecentErrors(PROJECT_ID, 1);
    expect(recent).toHaveLength(1);
  });

  it("should mark error as handled", () => {
    runtimeFeedbackService.startSession(PROJECT_ID);
    const error = runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "SyntaxError: test",
      source: "browser",
    });

    runtimeFeedbackService.markErrorHandled(PROJECT_ID, error.id);

    const unhandled = runtimeFeedbackService.getUnhandledErrors(PROJECT_ID);
    expect(unhandled.find(e => e.id === error.id)).toBeUndefined();
  });

  it("should mark fix attempted", () => {
    runtimeFeedbackService.startSession(PROJECT_ID);
    const error = runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "SyntaxError: test",
      source: "browser",
    });

    runtimeFeedbackService.markFixAttempted(PROJECT_ID, error.id);

    const recent = runtimeFeedbackService.getRecentErrors(PROJECT_ID);
    const found = recent.find(e => e.id === error.id);
    expect(found?.fixAttempted).toBe(true);
  });

  it("should handle markErrorHandled for nonexistent project", () => {
    expect(() => runtimeFeedbackService.markErrorHandled("no-project", "no-id")).not.toThrow();
  });

  it("should get session stats", () => {
    runtimeFeedbackService.startSession(PROJECT_ID);
    runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "SyntaxError: x",
      source: "browser",
    });
    runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "Hydration mismatch",
      source: "browser",
    });

    const stats = runtimeFeedbackService.getSessionStats(PROJECT_ID);
    expect(stats).not.toBeNull();
    expect(stats!.errorCount).toBeGreaterThanOrEqual(1);
    expect(stats!.recentErrorTypes).toBeDefined();
  });

  it("should return null stats for nonexistent project", () => {
    const stats = runtimeFeedbackService.getSessionStats("nonexistent");
    expect(stats).toBeNull();
  });

  it("should get logs with filters", () => {
    runtimeFeedbackService.startSession(PROJECT_ID);
    runtimeFeedbackService.reportLog(PROJECT_ID, { level: "info", message: "Info 1", source: "server" });
    runtimeFeedbackService.reportLog(PROJECT_ID, { level: "error", message: "Err 1", source: "server" });
    runtimeFeedbackService.reportLog(PROJECT_ID, { level: "info", message: "Info 2", source: "browser" });

    const errorLogs = runtimeFeedbackService.getLogs(PROJECT_ID, { level: "error" });
    expect(errorLogs).toHaveLength(1);

    const limited = runtimeFeedbackService.getLogs(PROJECT_ID, { limit: 1 });
    expect(limited).toHaveLength(1);
  });

  it("should return empty logs for nonexistent project", () => {
    const logs = runtimeFeedbackService.getLogs("nonexistent");
    expect(logs).toEqual([]);
  });

  it("should clear session data", () => {
    runtimeFeedbackService.startSession(PROJECT_ID);
    runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "Error",
      source: "browser",
    });
    runtimeFeedbackService.reportLog(PROJECT_ID, { level: "info", message: "Log", source: "server" });

    runtimeFeedbackService.clearSession(PROJECT_ID);

    const stats = runtimeFeedbackService.getSessionStats(PROJECT_ID);
    expect(stats?.errorCount).toBe(0);
    expect(stats?.warningCount).toBe(0);
  });

  it("should stop a session", () => {
    runtimeFeedbackService.startSession(PROJECT_ID);

    runtimeFeedbackService.stopSession(PROJECT_ID);

    const session = runtimeFeedbackService.startSession(PROJECT_ID);
    expect(session).toBeDefined();
  });

  it("should subscribe and unsubscribe from error events", () => {
    const callback = vi.fn();
    const unsub = runtimeFeedbackService.onError(callback);

    runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "SyntaxError: test",
      source: "browser",
    });

    expect(callback).toHaveBeenCalledTimes(1);

    unsub();

    runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "SyntaxError: test2",
      source: "browser",
    });

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("should subscribe and unsubscribe from log events", () => {
    const callback = vi.fn();
    const unsub = runtimeFeedbackService.onLog(callback);

    runtimeFeedbackService.reportLog(PROJECT_ID, {
      level: "info",
      message: "Test log",
      source: "server",
    });

    expect(callback).toHaveBeenCalledTimes(1);
    unsub();
  });

  it("should format errors for LLM context", () => {
    runtimeFeedbackService.startSession(PROJECT_ID);
    runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "SyntaxError: Unexpected token",
      file: "src/App.tsx",
      line: 10,
      source: "browser",
    });

    const formatted = runtimeFeedbackService.formatErrorsForLLM(PROJECT_ID);
    expect(formatted).toContain("RUNTIME ERRORS");
    expect(formatted).toContain("syntax_error");
  });

  it("should return empty string for formatErrorsForLLM when no errors", () => {
    runtimeFeedbackService.startSession(PROJECT_ID);
    const formatted = runtimeFeedbackService.formatErrorsForLLM(PROJECT_ID);
    expect(formatted).toBe("");
  });

  it("should extract file from stack trace", () => {
    const error = runtimeFeedbackService.reportError(PROJECT_ID, {
      message: "Error occurred",
      stack: "Error: oops\n    at myFunc (src/utils.ts:15:3)",
      source: "server",
    });

    expect(error.file).toBe("src/utils.ts");
    expect(error.line).toBe(15);
  });

  it("should destroy cleanly", () => {
    expect(() => runtimeFeedbackService.destroy()).not.toThrow();
  });
});
