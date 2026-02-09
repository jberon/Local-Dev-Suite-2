import { Request, Response } from "express";
import logger from "./logger";
import { TIMING } from "./constants";

export interface SSEConnection {
  id: string;
  send(event: string, data: unknown): void;
  sendData(data: unknown): void;
  sendError(message: string, code?: string): void;
  close(): void;
  onClose(callback: () => void): void;
  isConnected(): boolean;
}

const MAX_SSE_CONNECTIONS = 100;
const STALE_CHECK_INTERVAL_MS = 60_000;
const STALE_THRESHOLD_MS = 10 * 60 * 1000;

let connectionIdCounter = 0;

class SSEConnectionManager {
  private connections = new Map<string, { connectedAt: number; lastActivity: number; label?: string; close: () => void }>();
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.cleanupTimer = setInterval(() => this.cleanupStale(), STALE_CHECK_INTERVAL_MS);
  }

  register(id: string, label: string | undefined, closeFn: () => void): boolean {
    if (this.connections.size >= MAX_SSE_CONNECTIONS) {
      const oldest = this.getOldestInactive();
      if (oldest) {
        logger.info(`SSE evicting stale connection: ${oldest}`);
        const conn = this.connections.get(oldest);
        conn?.close();
        this.connections.delete(oldest);
      } else {
        return false;
      }
    }

    const now = Date.now();
    this.connections.set(id, { connectedAt: now, lastActivity: now, label, close: closeFn });
    return true;
  }

  recordActivity(id: string): void {
    const conn = this.connections.get(id);
    if (conn) conn.lastActivity = Date.now();
  }

  unregister(id: string): void {
    this.connections.delete(id);
  }

  getStats(): { active: number; max: number } {
    return { active: this.connections.size, max: MAX_SSE_CONNECTIONS };
  }

  closeAll(): void {
    for (const [id, conn] of this.connections) {
      try { conn.close(); } catch {}
    }
    this.connections.clear();
  }

  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.closeAll();
  }

  private cleanupStale(): void {
    const now = Date.now();
    for (const [id, conn] of this.connections) {
      if (now - conn.lastActivity > STALE_THRESHOLD_MS) {
        logger.info(`SSE cleaning up stale connection ${id} (label: ${conn.label})`);
        try { conn.close(); } catch {}
        this.connections.delete(id);
      }
    }
  }

  private getOldestInactive(): string | null {
    let oldestId: string | null = null;
    let oldestTime = Infinity;
    for (const [id, conn] of this.connections) {
      if (conn.lastActivity < oldestTime) {
        oldestTime = conn.lastActivity;
        oldestId = id;
      }
    }
    return oldestId;
  }
}

export const sseConnectionManager = new SSEConnectionManager();

export function createSSEConnection(req: Request, res: Response, label?: string): SSEConnection {
  const id = `sse_${++connectionIdCounter}_${Date.now()}`;

  let connected = true;
  const closeCallbacks: Array<() => void> = [];

  const closeFn = () => {
    if (!connected) return;
    connected = false;
    clearInterval(keepAlive);
    sseConnectionManager.unregister(id);
    res.end();
  };

  if (!sseConnectionManager.register(id, label, closeFn)) {
    logger.warn(`SSE connection limit reached (${MAX_SSE_CONNECTIONS}), rejecting: ${label}`);
    res.writeHead(503, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Too many active streaming connections" }));
    return {
      id,
      send() {},
      sendData() {},
      sendError() {},
      close() {},
      onClose() {},
      isConnected() { return false; },
    };
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();

  const keepAlive = setInterval(() => {
    if (connected) {
      res.write(": heartbeat\n\n");
    }
  }, TIMING.KEEPALIVE_INTERVAL_MS);

  req.on("close", () => {
    connected = false;
    clearInterval(keepAlive);
    sseConnectionManager.unregister(id);
    closeCallbacks.forEach((cb) => cb());
    if (label) {
      logger.debug(`SSE connection closed: ${label}`);
    }
  });

  return {
    id,
    send(event: string, data: unknown) {
      if (!connected) return;
      sseConnectionManager.recordActivity(id);
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    },
    sendData(data: unknown) {
      if (!connected) return;
      sseConnectionManager.recordActivity(id);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    },
    sendError(message: string, code?: string) {
      if (!connected) return;
      sseConnectionManager.recordActivity(id);
      res.write(`event: error\ndata: ${JSON.stringify({ message, code })}\n\n`);
    },
    close() {
      closeFn();
    },
    onClose(callback: () => void) {
      closeCallbacks.push(callback);
    },
    isConnected() {
      return connected;
    },
  };
}
