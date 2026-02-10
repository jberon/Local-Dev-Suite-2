import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock("../../lib/errors", () => ({
  getErrorMessage: vi.fn((e: any) => e?.message || String(e)),
}));

const workerInstances: any[] = [];

vi.mock("worker_threads", () => {
  return {
    Worker: class MockWorker {
      _listeners: Record<string, Function[]> = {};
      postMessage = vi.fn();
      terminate = vi.fn();
      removeListener = vi.fn((event: string, fn: Function) => {
        this._listeners[event] = (this._listeners[event] || []).filter(f => f !== fn);
      });
      on = vi.fn((event: string, fn: Function) => {
        if (!this._listeners[event]) this._listeners[event] = [];
        this._listeners[event].push(fn);
        return this;
      });
      emit(event: string, ...args: any[]) {
        (this._listeners[event] || []).forEach(fn => fn(...args));
      }
      constructor() {
        workerInstances.push(this);
      }
    }
  };
});

import { WorkerPool } from "../worker-pool.service";

describe("WorkerPool", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    workerInstances.length = 0;
  });

  describe("constructor", () => {
    it("should create a pool with specified size and label", () => {
      const p = new WorkerPool("/some/path.ts", 3, "my-pool");
      expect(p).toBeDefined();
    });

    it("should derive label from path when not provided", () => {
      const p = new WorkerPool("/some/my-worker.ts");
      expect(p).toBeDefined();
    });
  });

  describe("execute", () => {
    it("should initialize workers lazily on first execute", async () => {
      const pool = new WorkerPool("/fake/worker.ts", 2, "test-pool");

      const promise = pool.execute({ task: "test" });

      expect(workerInstances.length).toBe(2);

      workerInstances[0].emit("message", { success: true, result: "done" });

      const result = await promise;
      expect(result).toBe("done");
      expect(workerInstances[0].postMessage).toHaveBeenCalledWith({ task: "test" });
      pool.shutdown();
    });

    it("should reject when worker returns failure", async () => {
      const pool = new WorkerPool("/fake/worker.ts", 2, "test-err");

      const promise = pool.execute({ task: "fail" });

      workerInstances[0].emit("message", { success: false, error: "task failed" });

      await expect(promise).rejects.toThrow("task failed");
      pool.shutdown();
    });

    it("should queue tasks when no workers available", async () => {
      const pool = new WorkerPool("/fake/worker.ts", 1, "queue-pool");

      const p1 = pool.execute({ task: 1 });
      const p2 = pool.execute({ task: 2 });

      workerInstances[0].emit("message", { success: true, result: "r1" });
      const r1 = await p1;
      expect(r1).toBe("r1");

      workerInstances[0].emit("message", { success: true, result: "r2" });
      const r2 = await p2;
      expect(r2).toBe("r2");
      pool.shutdown();
    });
  });

  describe("shutdown", () => {
    it("should terminate all workers", () => {
      const pool = new WorkerPool("/fake/worker.ts", 2, "shutdown-test");

      pool.execute({ task: 1 }).catch(() => {});

      expect(workerInstances.length).toBe(2);

      pool.shutdown();

      for (const w of workerInstances) {
        expect(w.terminate).toHaveBeenCalled();
      }
    });

    it("should handle shutdown when no workers exist", () => {
      const pool = new WorkerPool("/fake/worker.ts", 2, "no-workers");
      expect(() => pool.shutdown()).not.toThrow();
    });

    it("should reject queued tasks on shutdown", async () => {
      const pool = new WorkerPool("/fake/worker.ts", 1, "queue-reject");

      pool.execute({ task: 1 }).catch(() => {});
      const p2 = pool.execute({ task: 2 });
      const p3 = pool.execute({ task: 3 });

      pool.shutdown();

      await expect(p2).rejects.toThrow("Pool shutting down");
      await expect(p3).rejects.toThrow("Pool shutting down");
    });
  });
});
