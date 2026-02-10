import { describe, it, expect, vi } from "vitest";
import { asyncHandler } from "./async-handler";
import { Request, Response, NextFunction } from "express";

function mockReqResNext() {
  const req = {} as Request;
  const res = {} as Response;
  const next = vi.fn() as NextFunction;
  return { req, res, next };
}

describe("asyncHandler", () => {
  it("calls the handler with req, res, next", async () => {
    const handler = vi.fn().mockResolvedValue(undefined);
    const wrapped = asyncHandler(handler);
    const { req, res, next } = mockReqResNext();

    await wrapped(req, res, next);

    expect(handler).toHaveBeenCalledWith(req, res, next);
  });

  it("does not call next on successful async handler", async () => {
    const handler = vi.fn().mockResolvedValue("ok");
    const wrapped = asyncHandler(handler);
    const { req, res, next } = mockReqResNext();

    await wrapped(req, res, next);

    expect(next).not.toHaveBeenCalled();
  });

  it("calls next with error when async handler rejects", async () => {
    const error = new Error("boom");
    const handler = vi.fn().mockRejectedValue(error);
    const wrapped = asyncHandler(handler);
    const { req, res, next } = mockReqResNext();

    await wrapped(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
  });

  it("propagates synchronous throws from handler", () => {
    const error = new Error("sync boom");
    const handler = vi.fn().mockImplementation(() => {
      throw error;
    });
    const wrapped = asyncHandler(handler);
    const { req, res, next } = mockReqResNext();

    expect(() => wrapped(req, res, next)).toThrow("sync boom");
  });

  it("works with synchronous handlers that return a value", async () => {
    const handler = vi.fn().mockReturnValue("sync result");
    const wrapped = asyncHandler(handler);
    const { req, res, next } = mockReqResNext();

    await wrapped(req, res, next);

    expect(next).not.toHaveBeenCalled();
  });
});
