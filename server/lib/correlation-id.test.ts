import { describe, it, expect, vi, beforeEach } from "vitest";
import { correlationIdMiddleware } from "./correlation-id";

function mockReqResNext() {
  const req: any = {
    headers: {},
  };
  const res: any = {
    setHeader: vi.fn(),
  };
  const next = vi.fn();
  return { req, res, next };
}

describe("correlationIdMiddleware", () => {
  it("generates a new correlation ID when none is provided", () => {
    const { req, res, next } = mockReqResNext();
    correlationIdMiddleware(req, res, next);
    expect(req.correlationId).toBeDefined();
    expect(typeof req.correlationId).toBe("string");
    expect(req.correlationId.length).toBeGreaterThan(0);
    expect(req.headers["x-correlation-id"]).toBe(req.correlationId);
    expect(res.setHeader).toHaveBeenCalledWith("X-Correlation-Id", req.correlationId);
    expect(next).toHaveBeenCalled();
  });

  it("uses existing x-correlation-id header if present", () => {
    const { req, res, next } = mockReqResNext();
    req.headers["x-correlation-id"] = "existing-id-123";
    correlationIdMiddleware(req, res, next);
    expect(req.correlationId).toBe("existing-id-123");
    expect(res.setHeader).toHaveBeenCalledWith("X-Correlation-Id", "existing-id-123");
    expect(next).toHaveBeenCalled();
  });

  it("generates new ID when header is empty string", () => {
    const { req, res, next } = mockReqResNext();
    req.headers["x-correlation-id"] = "";
    correlationIdMiddleware(req, res, next);
    expect(req.correlationId).not.toBe("");
    expect(req.correlationId.length).toBeGreaterThan(0);
  });

  it("generates new ID when header is an array", () => {
    const { req, res, next } = mockReqResNext();
    req.headers["x-correlation-id"] = ["id1", "id2"];
    correlationIdMiddleware(req, res, next);
    expect(req.correlationId).toBeDefined();
    expect(typeof req.correlationId).toBe("string");
    expect(req.correlationId).not.toBe("id1");
  });
});
