import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/errors", () => ({
  getErrorMessage: vi.fn((e: unknown) => e instanceof Error ? e.message : String(e)),
}));

import { useSSEStream } from "./use-sse-stream";

describe("useSSEStream", () => {
  it("is exported as a function", () => {
    expect(typeof useSSEStream).toBe("function");
  });
});
