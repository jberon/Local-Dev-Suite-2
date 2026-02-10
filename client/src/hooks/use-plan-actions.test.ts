import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/queryClient", () => ({
  apiRequest: vi.fn(),
  queryClient: { invalidateQueries: vi.fn() },
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/contexts/generation-context", () => ({
  useGeneration: () => ({
    setGenerationPhase: vi.fn(),
    setStreamingCode: vi.fn(),
    setShowCelebration: vi.fn(),
  }),
}));

vi.mock("@/contexts/home-panels-context", () => ({
  useHomePanels: () => ({
    setPanel: vi.fn(),
  }),
}));

vi.mock("@/hooks/use-generation-orchestrator", () => ({
  generateProjectName: vi.fn().mockReturnValue("Test"),
}));

vi.mock("@/lib/errors", () => ({
  getErrorMessage: vi.fn((e: unknown) => e instanceof Error ? e.message : String(e)),
}));

import { usePlanActions } from "./use-plan-actions";

describe("usePlanActions", () => {
  it("is exported as a function", () => {
    expect(typeof usePlanActions).toBe("function");
  });
});
