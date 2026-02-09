import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock("../auto-fix-loop.service", () => ({
  autoFixLoopService: {
    startAutoFixSession: vi.fn(),
  },
}));

vi.mock("../closed-loop-autofix.service", () => ({
  closedLoopAutoFixService: {
    validateAndFix: vi.fn(),
    getStatistics: vi.fn(),
  },
}));

import { autoFixLoopService } from "../auto-fix-loop.service";
import { closedLoopAutoFixService } from "../closed-loop-autofix.service";

describe("UnifiedAutoFixService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fixStatic() delegates to closedLoopAutoFixService.validateAndFix", async () => {
    const mockResult = {
      originalCode: "bad code",
      finalCode: "good code",
      wasFixed: true,
      totalAttempts: 1,
      attempts: [],
      errorsFound: 1,
      errorsFixed: 1,
      warningsFound: 0,
      durationMs: 100,
    };
    vi.mocked(closedLoopAutoFixService.validateAndFix).mockReturnValue(mockResult);

    const { unifiedAutoFixService } = await import("../unified-autofix.service");
    const result = unifiedAutoFixService.fixStatic("bad code", {
      filePath: "test.ts",
      modelUsed: "gpt-4",
    });

    expect(closedLoopAutoFixService.validateAndFix).toHaveBeenCalledWith(
      "bad code",
      "test.ts",
      "gpt-4",
      undefined
    );
    expect(result).toEqual(mockResult);
  });

  it("fixRuntime() delegates to autoFixLoopService.startAutoFixSession", async () => {
    const mockSession = {
      id: "session-1",
      projectId: "proj-1",
      status: "running" as const,
      maxIterations: 5,
      currentIteration: 0,
      originalErrors: [],
      fixAttempts: [],
      resolvedErrors: [],
      unresolvedErrors: [],
    };
    vi.mocked(autoFixLoopService.startAutoFixSession).mockResolvedValue(mockSession as any);

    const { unifiedAutoFixService } = await import("../unified-autofix.service");
    const result = await unifiedAutoFixService.fixRuntime("proj-1", { maxIterations: 5 });

    expect(autoFixLoopService.startAutoFixSession).toHaveBeenCalledWith("proj-1", { maxIterations: 5 });
    expect(result).toEqual(mockSession);
  });

  it("getStats() returns combined runtime and static stats", async () => {
    const mockStats = {
      totalSessions: 10,
      totalErrors: 20,
      totalFixed: 15,
      fixRate: 75,
      averageAttempts: 2,
      averageDurationMs: 500,
      strategyEffectiveness: {} as any,
      modelFixRates: {},
      topErrorCategories: [],
      recentTrend: { improving: true, recentFixRate: 80, overallFixRate: 75 },
    };
    vi.mocked(closedLoopAutoFixService.getStatistics).mockReturnValue(mockStats as any);

    const { unifiedAutoFixService } = await import("../unified-autofix.service");
    const stats = unifiedAutoFixService.getStats();

    expect(stats.runtime).toEqual({ activeSessions: 0 });
    expect(stats.static).toEqual(mockStats);
  });

  it("fixAll() runs static then runtime fixes", async () => {
    const mockStaticResult = {
      originalCode: "code",
      finalCode: "fixed",
      wasFixed: true,
      totalAttempts: 1,
      attempts: [],
      errorsFound: 1,
      errorsFixed: 1,
      warningsFound: 0,
      durationMs: 50,
    };
    const mockSession = {
      id: "s-1",
      projectId: "p-1",
      status: "completed" as const,
      maxIterations: 3,
      currentIteration: 1,
      originalErrors: [],
      fixAttempts: [],
      resolvedErrors: [],
      unresolvedErrors: [],
    };
    vi.mocked(closedLoopAutoFixService.validateAndFix).mockReturnValue(mockStaticResult);
    vi.mocked(autoFixLoopService.startAutoFixSession).mockResolvedValue(mockSession as any);

    const { unifiedAutoFixService } = await import("../unified-autofix.service");
    const result = await unifiedAutoFixService.fixAll("p-1", "code", { maxIterations: 3 });

    expect(result.staticResult).toEqual(mockStaticResult);
    expect(result.runtimeSession).toEqual(mockSession);
  });
});
