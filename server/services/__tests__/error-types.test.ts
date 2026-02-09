import { describe, it, expect } from "vitest";

import {
  getErrorMessage,
  toError,
  AppError,
  ValidationError,
  NotFoundError,
  RateLimitError,
} from "../../lib/errors";

describe("Error utilities", () => {
  describe("getErrorMessage", () => {
    it("extracts message from Error instance", () => {
      expect(getErrorMessage(new Error("fail"))).toBe("fail");
    });

    it("returns string directly", () => {
      expect(getErrorMessage("something broke")).toBe("something broke");
    });

    it("stringifies unknown types", () => {
      expect(getErrorMessage(42)).toBe("42");
      expect(getErrorMessage(null)).toBe("null");
      expect(getErrorMessage(undefined)).toBe("undefined");
    });
  });

  describe("toError", () => {
    it("returns same Error instance if already Error", () => {
      const err = new Error("original");
      expect(toError(err)).toBe(err);
    });

    it("wraps string in Error", () => {
      const result = toError("string error");
      expect(result).toBeInstanceOf(Error);
      expect(result.message).toBe("string error");
    });

    it("wraps unknown types in Error via String()", () => {
      const result = toError(123);
      expect(result).toBeInstanceOf(Error);
      expect(result.message).toBe("123");
    });
  });

  describe("Error class hierarchy", () => {
    it("AppError has statusCode and code", () => {
      const err = new AppError("app error", 503, "SERVICE_UNAVAILABLE");
      expect(err).toBeInstanceOf(Error);
      expect(err.name).toBe("AppError");
      expect(err.message).toBe("app error");
      expect(err.statusCode).toBe(503);
      expect(err.code).toBe("SERVICE_UNAVAILABLE");
    });

    it("ValidationError has 400 status and VALIDATION_ERROR code", () => {
      const err = new ValidationError("bad input");
      expect(err).toBeInstanceOf(AppError);
      expect(err.name).toBe("ValidationError");
      expect(err.statusCode).toBe(400);
      expect(err.code).toBe("VALIDATION_ERROR");
    });

    it("NotFoundError has 404 status and includes resource name", () => {
      const err = new NotFoundError("User");
      expect(err).toBeInstanceOf(AppError);
      expect(err.name).toBe("NotFoundError");
      expect(err.message).toBe("User not found");
      expect(err.statusCode).toBe(404);
      expect(err.code).toBe("NOT_FOUND");
    });

    it("RateLimitError has 429 status and default message", () => {
      const err = new RateLimitError();
      expect(err).toBeInstanceOf(AppError);
      expect(err.name).toBe("RateLimitError");
      expect(err.message).toBe("Rate limit exceeded");
      expect(err.statusCode).toBe(429);
      expect(err.code).toBe("RATE_LIMIT_EXCEEDED");
    });
  });
});
