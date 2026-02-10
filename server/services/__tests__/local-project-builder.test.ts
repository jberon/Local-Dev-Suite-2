import { describe, it, expect, vi, beforeEach } from "vitest";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { spawn } from "child_process";
import { EventEmitter } from "events";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));

vi.mock("fs", () => ({
  existsSync: vi.fn().mockReturnValue(true),
  mkdirSync: vi.fn(),
  writeFileSync: vi.fn(),
}));

vi.mock("child_process", () => ({
  spawn: vi.fn(),
  ChildProcess: class {},
}));

function createMockProcess() {
  const proc = new EventEmitter() as any;
  proc.stdout = new EventEmitter();
  proc.stderr = new EventEmitter();
  proc.pid = 12345;
  proc.killed = false;
  proc.kill = vi.fn(() => { proc.killed = true; });
  return proc;
}

import { localProjectBuilder } from "../local-project-builder.service";

describe("LocalProjectBuilderService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localProjectBuilder.destroy();
  });

  describe("getProjectPath", () => {
    it("returns path with sanitized project name and short id", () => {
      const result = localProjectBuilder.getProjectPath("abcdefgh-1234", "My Project!");
      expect(result).toContain("my-project-");
      expect(result).toContain("abcdefgh");
    });

    it("handles empty project name", () => {
      const result = localProjectBuilder.getProjectPath("id123456", "!!!!");
      expect(result).toContain("project");
    });
  });

  describe("writeProjectFiles", () => {
    it("writes files and returns project path", async () => {
      const files = [
        { path: "src/index.ts", content: "console.log('hi')" },
        { path: "package.json", content: "{}" },
      ];
      const result = await localProjectBuilder.writeProjectFiles("proj1234", "test-app", files);
      expect(result).toBeTruthy();
      expect(fs.writeFileSync).toHaveBeenCalledTimes(2);
    });

    it("skips files with unsafe paths", async () => {
      vi.mocked(fs.existsSync).mockReturnValue(true);
      const files = [
        { path: "../../../etc/passwd", content: "malicious" },
        { path: "safe/file.ts", content: "ok" },
      ];
      await localProjectBuilder.writeProjectFiles("proj1234", "test", files);
      expect(fs.writeFileSync).toHaveBeenCalledTimes(1);
    });
  });

  describe("installDependencies", () => {
    it("resolves on exit code 0", async () => {
      const mockProc = createMockProcess();
      vi.mocked(spawn).mockReturnValue(mockProc as any);

      const promise = localProjectBuilder.installDependencies("proj1", "/path");
      mockProc.emit("close", 0);
      await expect(promise).resolves.toBeUndefined();
    });

    it("rejects on non-zero exit code", async () => {
      const mockProc = createMockProcess();
      vi.mocked(spawn).mockReturnValue(mockProc as any);

      const promise = localProjectBuilder.installDependencies("proj1", "/path");
      mockProc.emit("close", 1);
      await expect(promise).rejects.toThrow("npm install failed");
    });

    it("rejects on error event", async () => {
      const mockProc = createMockProcess();
      vi.mocked(spawn).mockReturnValue(mockProc as any);

      const promise = localProjectBuilder.installDependencies("proj1", "/path");
      mockProc.emit("error", new Error("spawn failed"));
      await expect(promise).rejects.toThrow("spawn failed");
    });
  });

  describe("startDevServer", () => {
    it("returns a port number", async () => {
      const mockProc = createMockProcess();
      vi.mocked(spawn).mockReturnValue(mockProc as any);

      const port = await localProjectBuilder.startDevServer("proj1", "app", "/path");
      expect(port).toBeGreaterThanOrEqual(3001);
    });

    it("assigns different ports to different projects", async () => {
      const mockProc1 = createMockProcess();
      const mockProc2 = createMockProcess();
      vi.mocked(spawn).mockReturnValueOnce(mockProc1 as any).mockReturnValueOnce(mockProc2 as any);

      const port1 = await localProjectBuilder.startDevServer("proj1", "app1", "/p1");
      const port2 = await localProjectBuilder.startDevServer("proj2", "app2", "/p2");
      expect(port1).not.toBe(port2);
    });
  });

  describe("stopProject", () => {
    it("does nothing for unknown project", async () => {
      await expect(localProjectBuilder.stopProject("unknown")).resolves.toBeUndefined();
    });

    it("kills running process", async () => {
      const mockProc = createMockProcess();
      vi.mocked(spawn).mockReturnValue(mockProc as any);
      await localProjectBuilder.startDevServer("proj1", "app", "/path");

      await localProjectBuilder.stopProject("proj1");
      expect(mockProc.kill).toHaveBeenCalledWith("SIGTERM");
    });
  });

  describe("getStatus", () => {
    it("returns null for unknown project", () => {
      expect(localProjectBuilder.getStatus("unknown")).toBeNull();
    });

    it("returns status for tracked project", async () => {
      const mockProc = createMockProcess();
      vi.mocked(spawn).mockReturnValue(mockProc as any);
      await localProjectBuilder.startDevServer("proj1", "app", "/path");

      const status = localProjectBuilder.getStatus("proj1");
      expect(status).not.toBeNull();
      expect(status!.projectId).toBe("proj1");
      expect(status!.projectName).toBe("app");
    });
  });

  describe("getAllRunningProjects", () => {
    it("returns empty array when no projects", () => {
      expect(localProjectBuilder.getAllRunningProjects()).toEqual([]);
    });
  });

  describe("buildAndRun", () => {
    it("writes files, installs deps if package.json present, and starts server", async () => {
      const mockInstallProc = createMockProcess();
      const mockDevProc = createMockProcess();
      vi.mocked(spawn)
        .mockReturnValueOnce(mockInstallProc as any)
        .mockReturnValueOnce(mockDevProc as any);

      const files = [
        { path: "package.json", content: "{}" },
        { path: "index.ts", content: "console.log(1)" },
      ];

      const promise = localProjectBuilder.buildAndRun("proj1", "app", files);
      await vi.waitFor(() => { expect(spawn).toHaveBeenCalled(); });
      mockInstallProc.emit("close", 0);
      const result = await promise;

      expect(result.port).toBeGreaterThanOrEqual(3001);
      expect(result.projectPath).toBeTruthy();
    });

    it("skips install when no package.json", async () => {
      const mockDevProc = createMockProcess();
      vi.mocked(spawn).mockReturnValue(mockDevProc as any);

      const files = [{ path: "index.ts", content: "code" }];
      const result = await localProjectBuilder.buildAndRun("proj1", "app", files);
      expect(result.port).toBeGreaterThanOrEqual(3001);
      expect(spawn).toHaveBeenCalledTimes(1);
    });

    it("throws on install failure", async () => {
      const mockInstallProc = createMockProcess();
      vi.mocked(spawn).mockReturnValue(mockInstallProc as any);

      const files = [{ path: "package.json", content: "{}" }];
      const promise = localProjectBuilder.buildAndRun("proj1", "app", files);
      await vi.waitFor(() => { expect(spawn).toHaveBeenCalled(); });
      mockInstallProc.emit("close", 1);
      await expect(promise).rejects.toThrow();
    });
  });

  describe("event emitter", () => {
    it("supports on and emit", () => {
      const handler = vi.fn();
      localProjectBuilder.on("test-event", handler);
      localProjectBuilder.emit("test-event", { data: 1 });
      expect(handler).toHaveBeenCalledWith({ data: 1 });
    });

    it("supports off", () => {
      const handler = vi.fn();
      localProjectBuilder.on("test-event", handler);
      localProjectBuilder.off("test-event", handler);
      localProjectBuilder.emit("test-event");
      expect(handler).not.toHaveBeenCalled();
    });

    it("supports removeAllListeners", () => {
      const handler = vi.fn();
      localProjectBuilder.on("test-event", handler);
      localProjectBuilder.removeAllListeners("test-event");
      localProjectBuilder.emit("test-event");
      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe("destroy", () => {
    it("clears all state", () => {
      localProjectBuilder.destroy();
      expect(localProjectBuilder.getAllRunningProjects()).toEqual([]);
    });
  });
});
