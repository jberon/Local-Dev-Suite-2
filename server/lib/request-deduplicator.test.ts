import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { RequestDeduplicator, llmRequestDeduplicator } from "./request-deduplicator";

describe("RequestDeduplicator", () => {
  let dedup: RequestDeduplicator;

  beforeEach(() => {
    dedup = new RequestDeduplicator(1000);
    vi.useFakeTimers();
  });

  afterEach(() => {
    dedup.clear();
    vi.useRealTimers();
  });

  it("executes function and returns result", async () => {
    const result = await dedup.dedupe("key1", async () => 42);
    expect(result).toBe(42);
  });

  it("deduplicates concurrent requests with same string key", async () => {
    let callCount = 0;
    const fn = async () => {
      callCount++;
      return "result";
    };

    const p1 = dedup.dedupe("same-key", fn);
    const p2 = dedup.dedupe("same-key", fn);

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toBe("result");
    expect(r2).toBe("result");
    expect(callCount).toBe(1);
  });

  it("deduplicates concurrent requests with same object key", async () => {
    let callCount = 0;
    const fn = async () => {
      callCount++;
      return "data";
    };

    const key = { model: "gpt-4", prompt: "hello" };
    const p1 = dedup.dedupe(key, fn);
    const p2 = dedup.dedupe({ model: "gpt-4", prompt: "hello" }, fn);

    await Promise.all([p1, p2]);
    expect(callCount).toBe(1);
  });

  it("different keys execute separate functions", async () => {
    let callCount = 0;
    const fn = async () => {
      callCount++;
      return callCount;
    };

    const r1 = await dedup.dedupe("key-a", fn);
    const r2 = await dedup.dedupe("key-b", fn);
    expect(callCount).toBe(2);
  });

  it("hasPending returns true while request is in flight", async () => {
    let resolve: (val: string) => void;
    const promise = new Promise<string>((r) => {
      resolve = r;
    });

    const p = dedup.dedupe("pending-key", () => promise);
    expect(dedup.hasPending("pending-key")).toBe(true);

    resolve!("done");
    await p;
  });

  it("hasPending returns false for unknown key", () => {
    expect(dedup.hasPending("unknown")).toBe(false);
  });

  it("getPendingCount tracks pending requests", async () => {
    let resolve1: (val: string) => void;
    let resolve2: (val: string) => void;
    const p1 = new Promise<string>((r) => { resolve1 = r; });
    const p2 = new Promise<string>((r) => { resolve2 = r; });

    const d1 = dedup.dedupe("k1", () => p1);
    const d2 = dedup.dedupe("k2", () => p2);

    expect(dedup.getPendingCount()).toBe(2);

    resolve1!("a");
    resolve2!("b");
    await Promise.all([d1, d2]);
  });

  it("cleans up pending entry after completion with delay", async () => {
    const result = dedup.dedupe("cleanup-key", async () => "done");
    await result;
    expect(dedup.hasPending("cleanup-key")).toBe(true);
    vi.advanceTimersByTime(200);
    expect(dedup.hasPending("cleanup-key")).toBe(false);
  });

  it("propagates errors from the function", async () => {
    await expect(
      dedup.dedupe("err-key", async () => {
        throw new Error("fail");
      }),
    ).rejects.toThrow("fail");
  });

  it("deduplicates and propagates same error to all waiters", async () => {
    const fn = async () => {
      throw new Error("shared error");
    };

    const p1 = dedup.dedupe("err-shared", fn);
    const p2 = dedup.dedupe("err-shared", fn);

    await expect(p1).rejects.toThrow("shared error");
    await expect(p2).rejects.toThrow("shared error");
  });

  it("clear removes all pending entries", () => {
    dedup.dedupe("c1", () => new Promise(() => {}));
    dedup.dedupe("c2", () => new Promise(() => {}));
    expect(dedup.getPendingCount()).toBe(2);
    dedup.clear();
    expect(dedup.getPendingCount()).toBe(0);
  });
});

describe("llmRequestDeduplicator", () => {
  it("is a RequestDeduplicator instance", () => {
    expect(llmRequestDeduplicator).toBeInstanceOf(RequestDeduplicator);
  });

  it("has expected methods", () => {
    expect(typeof llmRequestDeduplicator.dedupe).toBe("function");
    expect(typeof llmRequestDeduplicator.hasPending).toBe("function");
    expect(typeof llmRequestDeduplicator.getPendingCount).toBe("function");
    expect(typeof llmRequestDeduplicator.clear).toBe("function");
  });
});
