import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/queryClient", () => ({
  apiRequest: vi.fn(),
  queryClient: { invalidateQueries: vi.fn() },
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/contexts/generation-context", () => ({
  useGeneration: () => ({
    isGenerating: false,
    setIsGenerating: vi.fn(),
    setGenerationPhase: vi.fn(),
    setStreamingCode: vi.fn(),
    setShowCelebration: vi.fn(),
    setLastError: vi.fn(),
  }),
}));

vi.mock("@/contexts/home-panels-context", () => ({
  useHomePanels: () => ({
    setPanel: vi.fn(),
  }),
}));

vi.mock("@/hooks/use-sse-generation-handlers", () => ({
  processOrchestratorStream: vi.fn(),
  processProductionStream: vi.fn(),
  processChatStream: vi.fn(),
}));

vi.mock("@/hooks/use-plan-actions", () => ({
  usePlanActions: () => ({
    handleCreatePlan: vi.fn(),
    handleApprovePlan: vi.fn(),
    handleRejectPlan: vi.fn(),
    handleStartBuild: vi.fn(),
    handleStartBuildingFromPlan: vi.fn(),
  }),
}));

vi.mock("@/lib/errors", () => ({
  getErrorMessage: vi.fn((e: unknown) => e instanceof Error ? e.message : String(e)),
}));

import { updateOrAddAction, generateProjectName, useGenerationOrchestrator } from "./use-generation-orchestrator";

describe("updateOrAddAction", () => {
  it("adds a new action with generated id", () => {
    const result = updateOrAddAction([], { type: "thinking", label: "test", status: "running" });
    expect(result).toHaveLength(1);
    expect(result[0].label).toBe("test");
    expect(result[0].id).toBeDefined();
  });

  it("marks running actions as completed for generate type", () => {
    const existing = [{ id: "1", type: "thinking" as const, label: "old", status: "running" as const }];
    const result = updateOrAddAction(existing, { type: "generate", label: "new", status: "running" });
    expect(result[0].status).toBe("completed");
    expect(result[1].label).toBe("new");
  });

  it("preserves existing id if provided", () => {
    const result = updateOrAddAction([], { id: "custom-id", type: "check", label: "test", status: "completed" });
    expect(result[0].id).toBe("custom-id");
  });
});

describe("generateProjectName", () => {
  it("extracts name from build prompt", () => {
    const name = generateProjectName("build a todo app");
    expect(name.toLowerCase()).toContain("todo");
  });

  it("extracts name from create prompt", () => {
    const name = generateProjectName("create a weather dashboard");
    expect(name.length).toBeGreaterThan(0);
  });

  it("truncates long names", () => {
    const name = generateProjectName("build a very long project name that goes on and on and on forever");
    expect(name.length).toBeLessThanOrEqual(35);
  });

  it("handles short prompts", () => {
    const name = generateProjectName("calculator");
    expect(name).toBe("Calculator");
  });

  it("title cases words", () => {
    const name = generateProjectName("hello world");
    expect(name).toBe("Hello World");
  });
});

describe("useGenerationOrchestrator", () => {
  it("is exported as a function", () => {
    expect(typeof useGenerationOrchestrator).toBe("function");
  });
});
