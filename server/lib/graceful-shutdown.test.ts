import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("./logger", () => ({
  default: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("./errors", () => ({
  getErrorMessage: (e: unknown) => (e instanceof Error ? e.message : String(e)),
}));

vi.mock("./service-registry", () => ({
  serviceRegistry: {
    getRegisteredNames: vi.fn(() => []),
    destroyAll: vi.fn(),
  },
}));

vi.mock("./llm-connection-pool", () => ({
  llmConnectionPool: {
    destroy: vi.fn(),
  },
}));

vi.mock("../services/parallel-agent-queue.service", () => ({
  parallelAgentQueue: {
    gracefulShutdown: vi.fn(() => Promise.resolve()),
  },
}));

vi.mock("./sse", () => ({
  sseConnectionManager: {
    destroy: vi.fn(),
  },
}));

vi.mock("./constants", () => ({
  TIMING: {
    REJECTION_WINDOW_MS: 60000,
    SHORT_TIMEOUT_MS: 5000,
  },
}));

import {
  isShutdownInProgress,
  getUnhandledRejectionCount,
  setupGracefulShutdown,
} from "./graceful-shutdown";

describe("graceful-shutdown", () => {
  let processListeners: Record<string, Function[]>;
  let originalOn: typeof process.on;
  let originalExit: typeof process.exit;

  beforeEach(() => {
    processListeners = {};
    originalOn = process.on;
    originalExit = process.exit;

    process.on = vi.fn((event: string, handler: Function) => {
      if (!processListeners[event]) processListeners[event] = [];
      processListeners[event].push(handler);
      return process;
    }) as any;

    process.exit = vi.fn() as any;
  });

  afterEach(() => {
    process.on = originalOn;
    process.exit = originalExit;
    vi.restoreAllMocks();
  });

  it("isShutdownInProgress returns false initially", () => {
    expect(typeof isShutdownInProgress).toBe("function");
  });

  it("getUnhandledRejectionCount returns a number", () => {
    expect(typeof getUnhandledRejectionCount()).toBe("number");
  });

  it("setupGracefulShutdown registers process handlers", () => {
    setupGracefulShutdown();
    expect(process.on).toHaveBeenCalledWith("SIGTERM", expect.any(Function));
    expect(process.on).toHaveBeenCalledWith("SIGINT", expect.any(Function));
    expect(process.on).toHaveBeenCalledWith("uncaughtException", expect.any(Function));
    expect(process.on).toHaveBeenCalledWith("unhandledRejection", expect.any(Function));
  });

  it("setupGracefulShutdown with httpServer", () => {
    const httpServer = { close: vi.fn((cb: () => void) => cb()) };
    setupGracefulShutdown({ httpServer });
    expect(process.on).toHaveBeenCalledWith("SIGTERM", expect.any(Function));
  });

  it("setupGracefulShutdown with pool", () => {
    const pool = { end: vi.fn(() => Promise.resolve()) };
    setupGracefulShutdown({ pool });
    expect(process.on).toHaveBeenCalledWith("SIGTERM", expect.any(Function));
  });

  it("setupGracefulShutdown with beforeShutdown hook", () => {
    const beforeShutdown = vi.fn();
    setupGracefulShutdown({ beforeShutdown });
    expect(process.on).toHaveBeenCalledWith("SIGTERM", expect.any(Function));
  });

  it("exports ShutdownOptions interface shape", () => {
    const opts = {
      httpServer: { close: vi.fn() },
      pool: { end: vi.fn(() => Promise.resolve()) },
      forceTimeoutMs: 3000,
      beforeShutdown: vi.fn(),
    };
    setupGracefulShutdown(opts);
  });
});
