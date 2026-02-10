import { describe, it, expect } from "vitest";
import {
  toError,
  getErrorMessage,
  AppError,
  ValidationError,
  NotFoundError,
  RateLimitError,
} from "./errors";

describe("toError", () => {
  it("returns the same Error instance if given an Error", () => {
    const err = new Error("test");
    expect(toError(err)).toBe(err);
  });

  it("wraps a string in an Error", () => {
    const result = toError("string error");
    expect(result).toBeInstanceOf(Error);
    expect(result.message).toBe("string error");
  });

  it("wraps a number in an Error via String()", () => {
    const result = toError(42);
    expect(result).toBeInstanceOf(Error);
    expect(result.message).toBe("42");
  });

  it("wraps null in an Error", () => {
    const result = toError(null);
    expect(result).toBeInstanceOf(Error);
    expect(result.message).toBe("null");
  });

  it("wraps undefined in an Error", () => {
    const result = toError(undefined);
    expect(result).toBeInstanceOf(Error);
    expect(result.message).toBe("undefined");
  });
});

describe("getErrorMessage", () => {
  it("returns message from an Error instance", () => {
    expect(getErrorMessage(new Error("msg"))).toBe("msg");
  });

  it("returns the string directly if given a string", () => {
    expect(getErrorMessage("direct")).toBe("direct");
  });

  it("converts non-string/non-Error to string", () => {
    expect(getErrorMessage(123)).toBe("123");
    expect(getErrorMessage(null)).toBe("null");
    expect(getErrorMessage(undefined)).toBe("undefined");
  });
});

describe("AppError", () => {
  it("sets default statusCode to 500", () => {
    const err = new AppError("server error");
    expect(err.message).toBe("server error");
    expect(err.statusCode).toBe(500);
    expect(err.code).toBeUndefined();
    expect(err.name).toBe("AppError");
    expect(err).toBeInstanceOf(Error);
  });

  it("accepts custom statusCode and code", () => {
    const err = new AppError("bad", 400, "BAD_REQUEST");
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe("BAD_REQUEST");
  });
});

describe("ValidationError", () => {
  it("has statusCode 400 and code VALIDATION_ERROR", () => {
    const err = new ValidationError("invalid input");
    expect(err.message).toBe("invalid input");
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe("VALIDATION_ERROR");
    expect(err.name).toBe("ValidationError");
    expect(err).toBeInstanceOf(AppError);
    expect(err).toBeInstanceOf(Error);
  });
});

describe("NotFoundError", () => {
  it("formats message with resource name", () => {
    const err = new NotFoundError("User");
    expect(err.message).toBe("User not found");
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe("NOT_FOUND");
    expect(err.name).toBe("NotFoundError");
    expect(err).toBeInstanceOf(AppError);
  });
});

describe("RateLimitError", () => {
  it("has default message", () => {
    const err = new RateLimitError();
    expect(err.message).toBe("Rate limit exceeded");
    expect(err.statusCode).toBe(429);
    expect(err.code).toBe("RATE_LIMIT_EXCEEDED");
    expect(err.name).toBe("RateLimitError");
    expect(err).toBeInstanceOf(AppError);
  });

  it("accepts custom message", () => {
    const err = new RateLimitError("too fast");
    expect(err.message).toBe("too fast");
  });
});
