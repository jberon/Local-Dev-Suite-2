import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));

import { isRateLimitError, batchProcess, batchProcessWithSSE } from "../utils";

describe("isRateLimitError", () => {
  it("returns true for 429 errors", () => {
    expect(isRateLimitError(new Error("Request failed with status 429"))).toBe(true);
  });

  it("returns true for RATELIMIT_EXCEEDED", () => {
    expect(isRateLimitError(new Error("RATELIMIT_EXCEEDED"))).toBe(true);
  });

  it("returns true for quota errors", () => {
    expect(isRateLimitError(new Error("You have exceeded your quota"))).toBe(true);
  });

  it("returns true for rate limit errors", () => {
    expect(isRateLimitError(new Error("rate limit reached"))).toBe(true);
  });

  it("returns false for other errors", () => {
    expect(isRateLimitError(new Error("Something else went wrong"))).toBe(false);
  });

  it("returns false for non-error values", () => {
    expect(isRateLimitError("just a string")).toBe(false);
  });
});

describe("batchProcess", () => {
  it("processes all items and returns results in order", async () => {
    const items = [1, 2, 3];
    const processor = vi.fn(async (item: number) => item * 2);
    const results = await batchProcess(items, processor);
    expect(results).toEqual([2, 4, 6]);
    expect(processor).toHaveBeenCalledTimes(3);
  });

  it("calls onProgress callback", async () => {
    const onProgress = vi.fn();
    await batchProcess([1, 2], async (item) => item, { onProgress });
    expect(onProgress).toHaveBeenCalledTimes(2);
    expect(onProgress).toHaveBeenCalledWith(expect.any(Number), 2, expect.any(Number));
  });

  it("handles empty input array", async () => {
    const results = await batchProcess([], async (item) => item);
    expect(results).toEqual([]);
  });

  it("aborts on non-rate-limit errors", async () => {
    const processor = vi.fn(async () => {
      throw new Error("fatal error");
    });
    await expect(batchProcess([1], processor, { retries: 1, minTimeout: 10 })).rejects.toThrow();
  });
});

describe("batchProcessWithSSE", () => {
  it("sends started, processing, progress, and complete events", async () => {
    const sendEvent = vi.fn();
    const items = ["a", "b"];
    const processor = vi.fn(async (item: string) => item.toUpperCase());

    const results = await batchProcessWithSSE(items, processor, sendEvent);
    expect(results).toEqual(["A", "B"]);
    expect(sendEvent).toHaveBeenCalledWith({ type: "started", total: 2 });
    expect(sendEvent).toHaveBeenCalledWith({ type: "processing", index: 0, item: "a" });
    expect(sendEvent).toHaveBeenCalledWith(expect.objectContaining({ type: "progress", index: 0, result: "A" }));
    expect(sendEvent).toHaveBeenCalledWith({ type: "complete", processed: 2, errors: 0 });
  });

  it("handles errors in individual items", async () => {
    const sendEvent = vi.fn();
    const processor = vi.fn(async () => {
      throw new Error("item error");
    });

    const results = await batchProcessWithSSE(["x"], processor, sendEvent, { retries: 0, minTimeout: 10 });
    expect(results).toHaveLength(1);
    expect(results[0]).toBeUndefined();
    expect(sendEvent).toHaveBeenCalledWith(expect.objectContaining({ type: "complete", errors: 1 }));
  });

  it("handles empty items array", async () => {
    const sendEvent = vi.fn();
    const results = await batchProcessWithSSE([], async (item) => item, sendEvent);
    expect(results).toEqual([]);
    expect(sendEvent).toHaveBeenCalledWith({ type: "started", total: 0 });
    expect(sendEvent).toHaveBeenCalledWith({ type: "complete", processed: 0, errors: 0 });
  });
});
