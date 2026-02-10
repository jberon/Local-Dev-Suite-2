import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  createLogger,
  setGlobalCorrelationId,
  getGlobalCorrelationId,
  generateCorrelationId,
  type CorrelationLogger,
  type LogLevel,
  type LogContext,
  type StructuredLog,
} from "./correlation-logger";

describe("correlation-logger", () => {
  let logSpy: ReturnType<typeof vi.spyOn>;
  let warnSpy: ReturnType<typeof vi.spyOn>;
  let errorSpy: ReturnType<typeof vi.spyOn>;
  let debugSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
    setGlobalCorrelationId(null as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("generateCorrelationId", () => {
    it("returns an 8-character string", () => {
      const id = generateCorrelationId();
      expect(id).toHaveLength(8);
    });

    it("generates unique ids", () => {
      const ids = new Set(Array.from({ length: 20 }, () => generateCorrelationId()));
      expect(ids.size).toBe(20);
    });
  });

  describe("global correlation id", () => {
    it("setGlobalCorrelationId and getGlobalCorrelationId", () => {
      setGlobalCorrelationId("test-global-id");
      expect(getGlobalCorrelationId()).toBe("test-global-id");
    });

    it("returns 'no-correlation' when not set", () => {
      expect(getGlobalCorrelationId()).toBe("no-correlation");
    });
  });

  describe("createLogger", () => {
    it("returns a logger with all expected methods", () => {
      const log = createLogger("test-id");
      expect(typeof log.debug).toBe("function");
      expect(typeof log.info).toBe("function");
      expect(typeof log.warn).toBe("function");
      expect(typeof log.error).toBe("function");
      expect(typeof log.child).toBe("function");
      expect(typeof log.timed).toBe("function");
      expect(log.correlationId).toBe("test-id");
    });

    it("uses provided correlation id", () => {
      const log = createLogger("my-corr-id");
      expect(log.correlationId).toBe("my-corr-id");
    });

    it("uses global correlation id when none provided", () => {
      setGlobalCorrelationId("global-123");
      const log = createLogger();
      expect(log.correlationId).toBe("global-123");
    });

    it("generates a new id when no global and none provided", () => {
      const log = createLogger();
      expect(log.correlationId).toBeDefined();
      expect(log.correlationId.length).toBe(8);
    });
  });

  describe("log methods", () => {
    it("info logs to console.log", () => {
      const log = createLogger("cid");
      log.info("test info");
      expect(logSpy).toHaveBeenCalled();
      const output = logSpy.mock.calls[0][0] as string;
      expect(output).toContain("[cid]");
      expect(output).toContain("INFO");
      expect(output).toContain("test info");
    });

    it("info includes context", () => {
      const log = createLogger("cid");
      log.info("with ctx", { phase: "build" });
      const output = logSpy.mock.calls[0][0] as string;
      expect(output).toContain("build");
    });

    it("warn logs to console.warn", () => {
      const log = createLogger("cid");
      log.warn("test warn");
      expect(warnSpy).toHaveBeenCalled();
    });

    it("error logs to console.error", () => {
      const log = createLogger("cid");
      log.error("test error");
      expect(errorSpy).toHaveBeenCalled();
    });

    it("error includes stack trace from Error", () => {
      const log = createLogger("cid");
      const err = new Error("boom");
      log.error("fail", err);
      expect(errorSpy).toHaveBeenCalled();
    });

    it("debug logs to console.debug in non-production", () => {
      const log = createLogger("cid");
      log.debug("debug msg");
      expect(debugSpy).toHaveBeenCalled();
    });

    it("log methods return StructuredLog object", () => {
      const log = createLogger("cid");
      const result = log.info("structured") as unknown as StructuredLog;
      expect(result).toHaveProperty("timestamp");
      expect(result).toHaveProperty("level", "info");
      expect(result).toHaveProperty("correlationId", "cid");
      expect(result).toHaveProperty("message", "structured");
    });
  });

  describe("child logger", () => {
    it("creates a child logger with same correlation id", () => {
      const parent = createLogger("parent-id");
      const child = parent.child({ userId: "u1" });
      expect(child.correlationId).toBe("parent-id");
    });
  });

  describe("timed", () => {
    it("logs start and completion with duration", async () => {
      const log = createLogger("timed-id");
      const result = await log.timed("operation", async () => {
        return 42;
      });
      expect(result).toBe(42);
      expect(logSpy).toHaveBeenCalledTimes(2);
      const startOutput = logSpy.mock.calls[0][0] as string;
      expect(startOutput).toContain("operation started");
      const endOutput = logSpy.mock.calls[1][0] as string;
      expect(endOutput).toContain("operation completed");
    });

    it("logs error when operation fails and rethrows", async () => {
      const log = createLogger("timed-id");
      await expect(
        log.timed("failing-op", async () => {
          throw new Error("timed failure");
        }),
      ).rejects.toThrow("timed failure");
      expect(logSpy).toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalled();
    });

    it("passes context to timed logs", async () => {
      const log = createLogger("timed-id");
      await log.timed("ctx-op", async () => "ok", { phase: "test" });
      const startOutput = logSpy.mock.calls[0][0] as string;
      expect(startOutput).toContain("test");
    });
  });
});
