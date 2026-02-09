import { getErrorMessage } from "../lib/errors";
import { Worker } from "worker_threads";
import { fileURLToPath } from "url";
import path from "path";
import logger from "../lib/logger";

interface QueuedTask {
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
  data: unknown;
}

interface WorkerEntry {
  worker: Worker;
  busy: boolean;
}

export class WorkerPool {
  private workers: WorkerEntry[] = [];
  private queue: QueuedTask[] = [];
  private workerPath: string;
  private poolSize: number;
  private initialized = false;
  private shuttingDown = false;
  private label: string;

  constructor(workerPath: string, poolSize: number = 2, label?: string) {
    this.workerPath = workerPath;
    this.poolSize = poolSize;
    this.label = label || path.basename(workerPath, path.extname(workerPath));
  }

  private initWorkers(): void {
    if (this.initialized || this.shuttingDown) return;

    for (let i = 0; i < this.poolSize; i++) {
      this.spawnWorker();
    }
    this.initialized = true;
    logger.info(`[WorkerPool:${this.label}] Initialized with ${this.poolSize} workers`);
  }

  private spawnWorker(): void {
    try {
      const worker = new Worker(this.workerPath, {
        execArgv: ["--import", "tsx"],
      });

      const entry: WorkerEntry = { worker, busy: false };

      worker.on("error", (err) => {
        logger.error(`[WorkerPool:${this.label}] Worker error`, {}, err);
        this.replaceWorker(entry);
      });

      worker.on("exit", (code) => {
        if (!this.shuttingDown && code !== 0) {
          logger.warn(`[WorkerPool:${this.label}] Worker exited with code ${code}, replacing`);
          this.replaceWorker(entry);
        }
      });

      this.workers.push(entry);
    } catch (err) {
      logger.error(`[WorkerPool:${this.label}] Failed to spawn worker`, {}, err instanceof Error ? err : new Error(getErrorMessage(err)));
    }
  }

  private replaceWorker(entry: WorkerEntry): void {
    if (this.shuttingDown) return;

    const idx = this.workers.indexOf(entry);
    if (idx !== -1) {
      this.workers.splice(idx, 1);
    }
    this.spawnWorker();
  }

  private getAvailableWorker(): WorkerEntry | null {
    return this.workers.find((w) => !w.busy) || null;
  }

  async execute<T>(data: unknown): Promise<T> {
    if (!this.initialized) {
      this.initWorkers();
    }

    return new Promise<T>((resolve, reject) => {
      const available = this.getAvailableWorker();
      if (available) {
        this.runTask(available, { resolve, reject, data });
      } else {
        this.queue.push({ resolve, reject, data });
      }
    });
  }

  private runTask(entry: WorkerEntry, task: QueuedTask): void {
    const { data } = task;
    entry.busy = true;

    const timeout = setTimeout(() => {
      cleanup();
      entry.busy = false;
      task.reject(new Error(`[WorkerPool:${this.label}] Task timed out after 30s`));
      this.processQueue();
    }, 30000);

    const onMessage = (result: { success: boolean; result?: unknown; error?: string }) => {
      cleanup();
      entry.busy = false;
      if (result.success) {
        task.resolve(result.result);
      } else {
        task.reject(new Error(result.error || "Worker task failed"));
      }
      this.processQueue();
    };

    const onError = (err: Error) => {
      cleanup();
      entry.busy = false;
      task.reject(err);
      this.processQueue();
    };

    const cleanup = () => {
      clearTimeout(timeout);
      entry.worker.removeListener("message", onMessage);
      entry.worker.removeListener("error", onError);
    };

    entry.worker.on("message", onMessage);
    entry.worker.on("error", onError);
    entry.worker.postMessage(data);
  }

  private processQueue(): void {
    if (this.queue.length === 0) return;

    const available = this.getAvailableWorker();
    if (available) {
      const task = this.queue.shift()!;
      this.runTask(available, task);
    }
  }

  shutdown(): void {
    this.shuttingDown = true;
    logger.info(`[WorkerPool:${this.label}] Shutting down ${this.workers.length} workers`);

    for (const entry of this.workers) {
      entry.worker.terminate();
    }
    this.workers = [];

    for (const task of this.queue) {
      task.reject(new Error(`[WorkerPool:${this.label}] Pool shutting down`));
    }
    this.queue = [];
  }
}
