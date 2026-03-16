import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../llm-client", () => ({
  createLLMClient: vi.fn(() => ({
    chat: { completions: { create: vi.fn() } },
  })),
  generateCompletion: vi.fn(() => Promise.resolve("")),
}));
vi.mock("../code-verifier.service", () => ({
  codeVerifierService: {
    verifyCode: vi.fn(() => ({ valid: true, errors: [], warnings: [] })),
  },
}));

import { unifiedAutoFixService } from "../unified-autofix.service";

describe("UnifiedAutoFixService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should be a defined service instance", () => {
    expect(unifiedAutoFixService).toBeDefined();
  });

  it("fixStatic() should return a StaticFixResult", () => {
    const result = unifiedAutoFixService.fixStatic("const x: number = 'hello';", {
      filePath: "test.ts",
      modelUsed: "gpt-4",
    });
    expect(result).toBeDefined();
    expect(result).toHaveProperty("originalCode");
    expect(result).toHaveProperty("finalCode");
    expect(result).toHaveProperty("wasFixed");
    expect(result).toHaveProperty("totalAttempts");
    expect(result).toHaveProperty("errorsFound");
    expect(result).toHaveProperty("errorsFixed");
  });

  it("fixStatic() handles empty code", () => {
    const result = unifiedAutoFixService.fixStatic("", { filePath: "test.ts" });
    expect(result.originalCode).toBe("");
    expect(typeof result.wasFixed).toBe("boolean");
  });

  it("getStats() should return runtime and static stats", () => {
    const stats = unifiedAutoFixService.getStats();
    expect(stats).toHaveProperty("runtime");
    expect(stats).toHaveProperty("static");
    expect(stats.runtime).toHaveProperty("activeSessions");
  });

  it("fixAll() should run both static and runtime fixes", async () => {
    const result = await unifiedAutoFixService.fixAll("proj-1", "const x = 1;", {
      maxIterations: 1,
    });
    expect(result).toHaveProperty("staticResult");
    expect(result).toHaveProperty("runtimeSession");
    expect(result.staticResult!.originalCode).toBe("const x = 1;");
  });
});
