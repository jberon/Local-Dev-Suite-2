import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/queryClient", () => ({
  queryClient: {
    invalidateQueries: vi.fn(),
  },
}));

import { useGeneration } from "./use-generation";

describe("useGeneration", () => {
  it("is exported as a function", () => {
    expect(typeof useGeneration).toBe("function");
  });
});
