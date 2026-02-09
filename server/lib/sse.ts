import { Request, Response } from "express";
import logger from "./logger";
import { TIMING } from "./constants";

export interface SSEConnection {
  send(event: string, data: unknown): void;
  sendData(data: unknown): void;
  sendError(message: string, code?: string): void;
  close(): void;
  onClose(callback: () => void): void;
  isConnected(): boolean;
}

export function createSSEConnection(req: Request, res: Response, label?: string): SSEConnection {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();

  let connected = true;
  const closeCallbacks: Array<() => void> = [];

  const keepAlive = setInterval(() => {
    if (connected) {
      res.write(": heartbeat\n\n");
    }
  }, TIMING.KEEPALIVE_INTERVAL_MS);

  req.on("close", () => {
    connected = false;
    clearInterval(keepAlive);
    closeCallbacks.forEach((cb) => cb());
    if (label) {
      logger.debug(`SSE connection closed: ${label}`);
    }
  });

  return {
    send(event: string, data: unknown) {
      if (!connected) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    },
    sendData(data: unknown) {
      if (!connected) return;
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    },
    sendError(message: string, code?: string) {
      if (!connected) return;
      res.write(`event: error\ndata: ${JSON.stringify({ message, code })}\n\n`);
    },
    close() {
      if (!connected) return;
      connected = false;
      clearInterval(keepAlive);
      res.end();
    },
    onClose(callback: () => void) {
      closeCallbacks.push(callback);
    },
    isConnected() {
      return connected;
    },
  };
}
