import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/correlation-logger", () => ({
  createLogger: vi.fn(() => ({
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  })),
  CorrelationLogger: vi.fn(),
}));

const mockGenerateCompletion = vi.fn();
vi.mock("../../llm-client", () => ({
  generateCompletion: (...args: unknown[]) => mockGenerateCompletion(...args),
  LLM_DEFAULTS: {
    maxTokens: { plan: 4096, fullStack: 8192 },
    temperature: { planner: 0.2, builder: 0.7 },
  },
}));

vi.mock("../../lib/constants", () => ({
  LLM: { DEFAULT_ENDPOINT: "http://localhost:1234/v1" },
  TIMING: { KV_CACHE_TTL_MS: 300000 },
}));

const mockDedupe = vi.fn();
vi.mock("../../lib/request-deduplicator", () => ({
  llmRequestDeduplicator: {
    dedupe: (...args: unknown[]) => mockDedupe(...args),
    getPendingCount: vi.fn(() => 0),
  },
}));

const mockCircuitExecute = vi.fn();
const mockIsAvailable = vi.fn(() => true);
const mockGetStats = vi.fn(() => ({ state: "closed", timeout: 30000, lastFailureTime: 0 }));
vi.mock("../../lib/circuit-breaker", () => ({
  llmCircuitBreaker: {
    execute: (...args: unknown[]) => mockCircuitExecute(...args),
    isAvailable: () => mockIsAvailable(),
    getStats: () => mockGetStats(),
  },
  CircuitOpenError: class CircuitOpenError extends Error {
    constructor() {
      super("Circuit is open");
      this.name = "CircuitOpenError";
    }
  },
}));

vi.mock("../../lib/llm-connection-pool", () => ({
  llmConnectionPool: {
    get: vi.fn(() => ({ models: { list: vi.fn() } })),
    markHealthy: vi.fn(),
    markUnhealthy: vi.fn(),
    getStats: vi.fn(() => ({})),
  },
}));

vi.mock("../../lib/llm-response-schemas", () => ({
  parsePlanResponse: vi.fn((response: string) => {
    try {
      const data = JSON.parse(response);
      return { success: true, data };
    } catch {
      return { success: false, error: "parse error" };
    }
  }),
  parseReviewResponse: vi.fn((response: string) => {
    try {
      const data = JSON.parse(response);
      return { success: true, data };
    } catch {
      return { success: false, error: "parse error" };
    }
  }),
}));

vi.mock("../../prompts", () => ({
  buildPlanningPrompt: vi.fn(() => "planning prompt"),
  buildBuildingPrompt: vi.fn(() => "building prompt"),
  buildReviewPrompt: vi.fn(() => "review prompt"),
}));

vi.mock("@shared/schema", () => ({
  llmSettingsSchema: { parse: vi.fn() },
  getOptimalTemperature: vi.fn(() => 0.5),
}));

import { GenerationService, createGenerationService } from "../generation.service";

function makeSettings(overrides = {}) {
  return {
    endpoint: "http://localhost:1234/v1",
    model: "test-model",
    useDualModels: false,
    plannerModel: "",
    builderModel: "",
    plannerTemperature: undefined,
    builderTemperature: undefined,
    ...overrides,
  } as any;
}

function makeStorage() {
  return {} as any;
}

describe("GenerationService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsAvailable.mockReturnValue(true);
  });

  describe("constructor", () => {
    it("creates instance with storage and settings", () => {
      const service = new GenerationService(makeStorage(), makeSettings());
      expect(service).toBeInstanceOf(GenerationService);
    });
  });

  describe("createGenerationService factory", () => {
    it("returns a GenerationService instance", () => {
      const service = createGenerationService(makeStorage(), makeSettings(), "corr-123");
      expect(service).toBeInstanceOf(GenerationService);
    });
  });

  describe("destroy", () => {
    it("does not throw", () => {
      const service = new GenerationService(makeStorage(), makeSettings());
      expect(() => service.destroy()).not.toThrow();
    });
  });

  describe("checkConnection", () => {
    it("returns connected true when circuit is available and models list succeeds", async () => {
      const service = new GenerationService(makeStorage(), makeSettings());
      const result = await service.checkConnection();
      expect(result.connected).toBe(true);
    });

    it("returns connected false when circuit breaker is unavailable", async () => {
      mockIsAvailable.mockReturnValue(false);
      mockGetStats.mockReturnValue({ state: "open", timeout: 30000, lastFailureTime: Date.now() - 5000 });
      const service = new GenerationService(makeStorage(), makeSettings());
      const result = await service.checkConnection();
      expect(result.connected).toBe(false);
      expect(result.error).toContain("Circuit breaker");
    });

    it("returns connected false when models.list throws", async () => {
      const { llmConnectionPool } = await import("../../lib/llm-connection-pool");
      vi.mocked(llmConnectionPool.get).mockReturnValueOnce({
        models: { list: vi.fn().mockRejectedValue(new Error("connection refused")) },
      } as any);

      const service = new GenerationService(makeStorage(), makeSettings());
      const result = await service.checkConnection();
      expect(result.connected).toBe(false);
      expect(result.error).toBe("connection refused");
    });
  });

  describe("generatePlan", () => {
    it("returns parsed plan on success", async () => {
      const planData = { summary: "test plan", tasks: [{ id: "1", title: "task1" }] };
      mockDedupe.mockImplementation((_key: unknown, fn: () => Promise<string>) => fn());
      mockCircuitExecute.mockImplementation((fn: () => Promise<string>) => fn());
      mockGenerateCompletion.mockResolvedValue(JSON.stringify(planData));

      const service = new GenerationService(makeStorage(), makeSettings());
      const result = await service.generatePlan("build a todo app");
      expect(result).toEqual(planData);
    });

    it("returns null when parse fails", async () => {
      mockDedupe.mockImplementation((_key: unknown, fn: () => Promise<string>) => fn());
      mockCircuitExecute.mockImplementation((fn: () => Promise<string>) => fn());
      mockGenerateCompletion.mockResolvedValue("not valid json {{{");

      const service = new GenerationService(makeStorage(), makeSettings());
      const result = await service.generatePlan("build something");
      expect(result).toBeNull();
    });

    it("returns null on CircuitOpenError", async () => {
      const { CircuitOpenError } = await import("../../lib/circuit-breaker");
      mockDedupe.mockRejectedValue(new (CircuitOpenError as any)());

      const service = new GenerationService(makeStorage(), makeSettings());
      const result = await service.generatePlan("build something");
      expect(result).toBeNull();
    });

    it("returns null on generic error", async () => {
      mockDedupe.mockRejectedValue(new Error("network error"));

      const service = new GenerationService(makeStorage(), makeSettings());
      const result = await service.generatePlan("build something");
      expect(result).toBeNull();
    });
  });

  describe("generateFile", () => {
    it("returns cleaned content on success", async () => {
      mockCircuitExecute.mockImplementation((fn: () => Promise<string>) => fn());
      mockGenerateCompletion.mockResolvedValue("```typescript\nconsole.log('hello');\n```");

      const service = new GenerationService(makeStorage(), makeSettings());
      const result = await service.generateFile({
        filePath: "src/index.ts",
        fileType: "typescript",
        task: "generate entry",
        plan: "create index file",
        existingCode: "",
      } as any);
      expect(result).toBe("console.log('hello');");
    });

    it("returns null on error", async () => {
      mockCircuitExecute.mockRejectedValue(new Error("timeout"));

      const service = new GenerationService(makeStorage(), makeSettings());
      const result = await service.generateFile({
        filePath: "src/index.ts",
        fileType: "typescript",
      } as any);
      expect(result).toBeNull();
    });
  });

  describe("generateReview", () => {
    it("returns parsed review on success", async () => {
      const reviewData = { issues: [{ severity: "low", description: "minor" }], strengths: [] };
      mockGenerateCompletion.mockResolvedValue(JSON.stringify(reviewData));

      const service = new GenerationService(makeStorage(), makeSettings());
      const result = await service.generateReview({ qualityProfile: "demo" } as any);
      expect(result).toEqual(reviewData);
    });

    it("returns null when parse fails", async () => {
      mockGenerateCompletion.mockResolvedValue("bad json");

      const service = new GenerationService(makeStorage(), makeSettings());
      const result = await service.generateReview({ qualityProfile: "demo" } as any);
      expect(result).toBeNull();
    });

    it("returns null on error", async () => {
      mockGenerateCompletion.mockRejectedValue(new Error("fail"));

      const service = new GenerationService(makeStorage(), makeSettings());
      const result = await service.generateReview({ qualityProfile: "demo" } as any);
      expect(result).toBeNull();
    });
  });

  describe("dual model config", () => {
    it("uses planner model when useDualModels is true", async () => {
      const planData = { summary: "test", tasks: [] };
      mockDedupe.mockImplementation((_key: unknown, fn: () => Promise<string>) => fn());
      mockCircuitExecute.mockImplementation((fn: () => Promise<string>) => fn());
      mockGenerateCompletion.mockResolvedValue(JSON.stringify(planData));

      const service = new GenerationService(makeStorage(), makeSettings({
        useDualModels: true,
        plannerModel: "planner-model",
        builderModel: "builder-model",
        plannerTemperature: 0.1,
      }));
      await service.generatePlan("test");
      expect(mockGenerateCompletion).toHaveBeenCalled();
    });
  });

  describe("stats methods", () => {
    it("getConnectionPoolStats returns stats", () => {
      const service = new GenerationService(makeStorage(), makeSettings());
      expect(service.getConnectionPoolStats()).toBeDefined();
    });

    it("getCircuitBreakerStats returns stats", () => {
      const service = new GenerationService(makeStorage(), makeSettings());
      expect(service.getCircuitBreakerStats()).toBeDefined();
    });

    it("getDeduplicatorStats returns pending count", () => {
      const service = new GenerationService(makeStorage(), makeSettings());
      const stats = service.getDeduplicatorStats();
      expect(stats).toHaveProperty("pendingRequests");
    });
  });
});
