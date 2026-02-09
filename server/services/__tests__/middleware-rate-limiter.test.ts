import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { rateLimiter } from "../../middleware/rate-limiter";

function createMockReqRes(ip: string = "127.0.0.1") {
  const req = { ip } as any;
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as any;
  const next = vi.fn();
  return { req, res, next };
}

describe("rateLimiter middleware", () => {
  let middleware: ReturnType<typeof rateLimiter>;

  beforeEach(() => {
    middleware = rateLimiter({ windowMs: 60_000, maxRequests: 3, message: "Rate limited" });
  });

  it("should allow requests within the limit", () => {
    const { req, res, next } = createMockReqRes("10.0.0.1");

    middleware(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);

    const m2 = createMockReqRes("10.0.0.1");
    middleware(m2.req, m2.res, m2.next);
    expect(m2.next).toHaveBeenCalledTimes(1);

    const m3 = createMockReqRes("10.0.0.1");
    middleware(m3.req, m3.res, m3.next);
    expect(m3.next).toHaveBeenCalledTimes(1);
  });

  it("should return 429 when limit is exceeded", () => {
    const ip = "10.0.0.2";

    for (let i = 0; i < 3; i++) {
      const { req, res, next } = createMockReqRes(ip);
      middleware(req, res, next);
    }

    const { req, res, next } = createMockReqRes(ip);
    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: "Rate limited" })
    );
  });

  it("should track different IPs independently", () => {
    const ip1 = "10.0.0.3";
    const ip2 = "10.0.0.4";

    for (let i = 0; i < 3; i++) {
      const { req, res, next } = createMockReqRes(ip1);
      middleware(req, res, next);
    }

    const { req, res, next } = createMockReqRes(ip1);
    middleware(req, res, next);
    expect(res.status).toHaveBeenCalledWith(429);

    const m2 = createMockReqRes(ip2);
    middleware(m2.req, m2.res, m2.next);
    expect(m2.next).toHaveBeenCalledTimes(1);
  });

  it("should reset after the window expires", () => {
    const ip = "10.0.0.5";
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now);

    for (let i = 0; i < 3; i++) {
      const { req, res, next } = createMockReqRes(ip);
      middleware(req, res, next);
    }

    const blocked = createMockReqRes(ip);
    middleware(blocked.req, blocked.res, blocked.next);
    expect(blocked.res.status).toHaveBeenCalledWith(429);

    vi.spyOn(Date, "now").mockReturnValue(now + 60_001);

    const allowed = createMockReqRes(ip);
    middleware(allowed.req, allowed.res, allowed.next);
    expect(allowed.next).toHaveBeenCalledTimes(1);

    vi.restoreAllMocks();
  });

  it("should include retryAfterMs in the 429 response", () => {
    const ip = "10.0.0.6";

    for (let i = 0; i < 3; i++) {
      const { req, res, next } = createMockReqRes(ip);
      middleware(req, res, next);
    }

    const { req, res, next } = createMockReqRes(ip);
    middleware(req, res, next);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        retryAfterMs: expect.any(Number),
      })
    );
  });
});
