import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/queryClient", () => ({
  apiRequest: vi.fn(),
  queryClient: { invalidateQueries: vi.fn() },
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

vi.mock("@/lib/request-classifier", () => ({
  classifyRequest: vi.fn().mockReturnValue({ intent: "build", confidence: 0.8, reasoning: "test" }),
  shouldUsePlanner: vi.fn().mockReturnValue(false),
  getIntentDescription: vi.fn().mockReturnValue("Building"),
}));

vi.mock("@/hooks/use-generation-orchestrator", () => ({
  generateProjectName: vi.fn().mockReturnValue("Test Project"),
}));

vi.mock("@/lib/errors", () => ({
  getErrorMessage: vi.fn((e: unknown) => e instanceof Error ? e.message : String(e)),
}));

vi.mock("jszip", () => ({
  default: vi.fn().mockImplementation(() => ({
    file: vi.fn(),
    generateAsync: vi.fn().mockResolvedValue(new Blob()),
  })),
}));

import { useHomeHandlers } from "./use-home-handlers";

describe("useHomeHandlers", () => {
  it("is exported as a function", () => {
    expect(typeof useHomeHandlers).toBe("function");
  });
});
