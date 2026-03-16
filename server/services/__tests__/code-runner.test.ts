import { describe, it, expect, vi, beforeEach } from "vitest";
import { EventEmitter } from "events";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock("child_process", () => ({
  spawn: vi.fn(() => {
    const proc = new EventEmitter();
    (proc as any).stdout = new EventEmitter();
    (proc as any).stderr = new EventEmitter();
    (proc as any).kill = vi.fn();
    setTimeout(() => {
      (proc as any).stdout.emit("data", Buffer.from("hello world\n"));
      proc.emit("close", 0);
    }, 10);
    return proc;
  }),
}));

vi.mock("fs/promises", () => ({
  readFile: vi.fn(),
  writeFile: vi.fn(),
  mkdir: vi.fn(),
  access: vi.fn(),
}));

import { codeRunnerService } from "../code-runner.service";
import { spawn } from "child_process";

describe("CodeRunnerService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("runCommand should return success result for exit code 0", async () => {
    const result = await codeRunnerService.runCommand("echo", ["hello"], {});
    expect(result.success).toBe(true);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("hello world");
    expect(result.executionTimeMs).toBeGreaterThanOrEqual(0);
  });

  it("runCommand should capture stderr on failure", async () => {
    (spawn as any).mockImplementationOnce(() => {
      const proc = new EventEmitter();
      (proc as any).stdout = new EventEmitter();
      (proc as any).stderr = new EventEmitter();
      (proc as any).kill = vi.fn();
      setTimeout(() => {
        (proc as any).stderr.emit("data", Buffer.from("error: something went wrong\n"));
        proc.emit("close", 1);
      }, 10);
      return proc;
    });

    const result = await codeRunnerService.runCommand("bad-cmd", [], {});
    expect(result.success).toBe(false);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("error: something went wrong");
  });

  it("runCommand should handle process spawn error", async () => {
    (spawn as any).mockImplementationOnce(() => {
      const proc = new EventEmitter();
      (proc as any).stdout = new EventEmitter();
      (proc as any).stderr = new EventEmitter();
      (proc as any).kill = vi.fn();
      setTimeout(() => {
        proc.emit("error", new Error("ENOENT: command not found"));
      }, 10);
      return proc;
    });

    const result = await codeRunnerService.runCommand("nonexistent", [], {});
    expect(result.success).toBe(false);
    expect(result.exitCode).toBeNull();
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0].type).toBe("runtime");
  });

  it("runTypeScriptFile delegates to runCommand with tsx", async () => {
    const result = await codeRunnerService.runTypeScriptFile("test.ts");
    expect(spawn).toHaveBeenCalledWith("npx", ["tsx", "test.ts"], expect.any(Object));
    expect(result.success).toBe(true);
  });

  it("runNpmScript delegates to runCommand with npm run", async () => {
    const result = await codeRunnerService.runNpmScript("build");
    expect(spawn).toHaveBeenCalledWith("npm", ["run", "build"], expect.any(Object));
    expect(result.success).toBe(true);
  });
});
