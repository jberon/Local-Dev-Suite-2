import { Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";

declare global {
  namespace Express {
    interface Request {
      correlationId: string;
    }
  }
}

export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const existing = req.headers["x-correlation-id"];
  const correlationId = typeof existing === "string" && existing.length > 0
    ? existing
    : randomUUID();

  req.correlationId = correlationId;
  req.headers["x-correlation-id"] = correlationId;
  res.setHeader("X-Correlation-Id", correlationId);

  next();
}
