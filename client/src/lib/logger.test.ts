import { describe, it, expect, vi, beforeEach } from "vitest";
import { logger } from "./logger";

describe("logger", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    logger.setEnabled(true);
    logger.setMinLevel("debug");
  });

  it("logs info messages when enabled", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    logger.info("test message");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toContain("[INFO]");
    expect(spy.mock.calls[0][0]).toContain("test message");
  });

  it("logs warn messages", () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    logger.warn("warning");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toContain("[WARN]");
  });

  it("logs error messages", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logger.error("error msg");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toContain("[ERROR]");
  });

  it("logs debug messages when minLevel is debug", () => {
    const spy = vi.spyOn(console, "debug").mockImplementation(() => {});
    logger.debug("debug msg");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toContain("[DEBUG]");
  });

  it("does not log debug when minLevel is info", () => {
    logger.setMinLevel("info");
    const spy = vi.spyOn(console, "debug").mockImplementation(() => {});
    logger.debug("hidden");
    expect(spy).not.toHaveBeenCalled();
  });

  it("does not log when disabled", () => {
    logger.setEnabled(false);
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    logger.info("hidden");
    expect(spy).not.toHaveBeenCalled();
  });

  it("includes prefix in messages", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    logger.info("test");
    expect(spy.mock.calls[0][0]).toContain("[LocalForge]");
  });

  it("passes extra args to console", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    logger.info("msg", { data: 1 });
    expect(spy).toHaveBeenCalledWith(expect.any(String), { data: 1 });
  });
});
