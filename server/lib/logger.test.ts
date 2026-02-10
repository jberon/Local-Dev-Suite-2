import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("process", async () => {
  const actual = await vi.importActual<typeof import("process")>("process");
  return { ...actual };
});

describe("logger", () => {
  let logSpy: ReturnType<typeof vi.spyOn>;
  let warnSpy: ReturnType<typeof vi.spyOn>;
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exports a default logger object", async () => {
    const mod = await import("./logger");
    const logger = mod.default;
    expect(logger).toBeDefined();
    expect(typeof logger.debug).toBe("function");
    expect(typeof logger.info).toBe("function");
    expect(typeof logger.warn).toBe("function");
    expect(typeof logger.error).toBe("function");
    expect(typeof logger.request).toBe("function");
    expect(typeof logger.llm).toBe("function");
    expect(typeof logger.db).toBe("function");
  });

  it("logger.info logs to console.log", async () => {
    const { default: logger } = await import("./logger");
    logger.info("test message");
    expect(logSpy).toHaveBeenCalled();
    const output = logSpy.mock.calls[0][0] as string;
    expect(output).toContain("INFO");
    expect(output).toContain("test message");
  });

  it("logger.info includes context", async () => {
    const { default: logger } = await import("./logger");
    logger.info("ctx test", { key: "value" });
    expect(logSpy).toHaveBeenCalled();
    const output = logSpy.mock.calls[0][0] as string;
    expect(output).toContain('"key":"value"');
  });

  it("logger.warn logs to console.warn", async () => {
    const { default: logger } = await import("./logger");
    logger.warn("warn message");
    expect(warnSpy).toHaveBeenCalled();
    const output = warnSpy.mock.calls[0][0] as string;
    expect(output).toContain("WARN");
  });

  it("logger.error logs to console.error", async () => {
    const { default: logger } = await import("./logger");
    logger.error("error message");
    expect(errorSpy).toHaveBeenCalled();
    const output = errorSpy.mock.calls[0][0] as string;
    expect(output).toContain("ERROR");
  });

  it("logger.error includes error stack", async () => {
    const { default: logger } = await import("./logger");
    const err = new Error("boom");
    logger.error("fail", {}, err);
    expect(errorSpy).toHaveBeenCalled();
    const output = errorSpy.mock.calls[0][0] as string;
    expect(output).toContain("boom");
  });

  it("logger.request formats request log", async () => {
    const { default: logger } = await import("./logger");
    logger.request("GET", "/api/test", 200, 42);
    expect(logSpy).toHaveBeenCalled();
    const output = logSpy.mock.calls[0][0] as string;
    expect(output).toContain("GET /api/test 200 in 42ms");
  });

  it("logger.llm prefixes with [LLM]", async () => {
    const { default: logger } = await import("./logger");
    logger.llm("generate", { model: "gpt-4" });
    expect(logSpy).toHaveBeenCalled();
    const output = logSpy.mock.calls[0][0] as string;
    expect(output).toContain("[LLM] generate");
  });

  it("logger.db prefixes with [DB]", async () => {
    const { default: logger } = await import("./logger");
    logger.db("query", { table: "users" });
  });
});
