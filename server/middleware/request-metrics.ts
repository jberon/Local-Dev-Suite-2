import { Request, Response, NextFunction } from "express";
import { metricsCollector } from "../lib/metrics";

export function requestMetrics(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();
  res.on("finish", () => {
    const durationMs = Date.now() - start;
    const isError = res.statusCode >= 400;
    if (req.path.startsWith("/api/")) {
      metricsCollector.recordRequest(req.method, req.path, durationMs, isError);
    }
  });
  next();
}
