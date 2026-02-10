import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/queryClient", () => ({
  queryClient: { invalidateQueries: vi.fn() },
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

vi.mock("@/hooks/use-generation-orchestrator", () => ({
  updateOrAddAction: vi.fn((prev: any[], action: any) => [...prev, action]),
}));

import { processOrchestratorStream, processProductionStream, processChatStream } from "./use-sse-generation-handlers";
import type { SSEHandlerDeps } from "./use-sse-generation-handlers";

describe("SSE generation handlers", () => {
  it("processOrchestratorStream is exported as a function", () => {
    expect(typeof processOrchestratorStream).toBe("function");
  });

  it("processProductionStream is exported as a function", () => {
    expect(typeof processProductionStream).toBe("function");
  });

  it("processChatStream is exported as a function", () => {
    expect(typeof processChatStream).toBe("function");
  });

  it("processOrchestratorStream throws when no reader", async () => {
    const deps = createMockDeps();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 200 })
    );
    Object.defineProperty((await fetch("/")), "body", { value: null });

    await expect(
      processOrchestratorStream("p1", "content", deps)
    ).rejects.toThrow();
  });

  it("processProductionStream throws when no reader", async () => {
    const deps = createMockDeps();
    const mockResponse = { body: null, ok: true } as unknown as Response;
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockResponse);

    await expect(
      processProductionStream("p1", "content", deps)
    ).rejects.toThrow("No response body");
  });

  it("processChatStream throws when no reader", async () => {
    const mockResponse = { body: null, ok: true } as unknown as Response;
    const deps = createMockDeps();

    await expect(
      processChatStream(mockResponse, "p1", "content", deps)
    ).rejects.toThrow("No response body");
  });
});

function createMockDeps(): SSEHandlerDeps {
  return {
    settings: {} as any,
    isMobile: false,
    setOrchestratorPhase: vi.fn(),
    setOrchestratorThinking: vi.fn(),
    setOrchestratorTasks: vi.fn(),
    setGenerationPhase: vi.fn(),
    setStreamingCode: vi.fn(),
    setShowCelebration: vi.fn(),
    setCurrentActions: vi.fn(),
    setPanel: vi.fn(),
    setPreviewReady: vi.fn(),
    handleMobileTabChange: vi.fn(),
    toast: vi.fn(),
  };
}
