import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

const mockGenerateCompletion = vi.fn();
vi.mock("../../llm-client", () => ({
  generateCompletion: (...args: unknown[]) => mockGenerateCompletion(...args),
  LLM_DEFAULTS: {
    temperature: { planner: 0.2, builder: 0.7 },
    maxTokens: { plan: 4096, fullStack: 8192 },
  },
}));

vi.mock("../../lib/constants", () => ({
  LLM: { DEFAULT_ENDPOINT: "http://localhost:1234/v1" },
}));

vi.mock("@shared/schema", () => ({
  getOptimalTemperature: vi.fn((model: string, role: string) => {
    if (role === "planner") return 0.2;
    return 0.7;
  }),
}));

import { BaseOrchestrator, type LLMConfig } from "../orchestrator/base-orchestrator";
import { logger } from "../../lib/logger";

interface TestEvent {
  type: string;
  data?: string;
}

class ConcreteOrchestrator extends BaseOrchestrator<TestEvent> {
  getAborted() {
    return this.aborted;
  }

  getSettings() {
    return this.settings;
  }

  publicEmit(event: TestEvent) {
    this.emit(event);
  }

  publicGetPlannerConfig(): LLMConfig {
    return this.getPlannerConfig();
  }

  publicGetBuilderConfig(): LLMConfig {
    return this.getBuilderConfig();
  }

  async publicCreateLLMCompletion(
    config: LLMConfig,
    systemPrompt: string,
    userPrompt: string,
    maxTokens: number
  ) {
    return this.createLLMCompletion(config, systemPrompt, userPrompt, maxTokens);
  }

  publicLog(message: string, meta?: Record<string, unknown>) {
    this.log(message, meta);
  }

  publicLogWarn(message: string, meta?: Record<string, unknown>) {
    this.logWarn(message, meta);
  }

  publicLogError(message: string, meta?: Record<string, unknown>) {
    this.logError(message, meta);
  }
}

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

describe("BaseOrchestrator", () => {
  let events: TestEvent[];
  let orchestrator: ConcreteOrchestrator;

  beforeEach(() => {
    vi.clearAllMocks();
    events = [];
    orchestrator = new ConcreteOrchestrator(makeSettings(), (e) => events.push(e));
  });

  describe("constructor", () => {
    it("stores settings and event handler", () => {
      expect(orchestrator.getSettings().model).toBe("test-model");
      expect(orchestrator.getAborted()).toBe(false);
    });
  });

  describe("abort", () => {
    it("sets aborted to true", () => {
      orchestrator.abort();
      expect(orchestrator.getAborted()).toBe(true);
    });
  });

  describe("emit", () => {
    it("calls onEvent with the event", () => {
      orchestrator.publicEmit({ type: "test", data: "hello" });
      expect(events).toHaveLength(1);
      expect(events[0]).toEqual({ type: "test", data: "hello" });
    });
  });

  describe("getPlannerConfig", () => {
    it("returns single model config when useDualModels is false", () => {
      const config = orchestrator.publicGetPlannerConfig();
      expect(config.endpoint).toBe("http://localhost:1234/v1");
      expect(config.model).toBe("test-model");
      expect(config.temperature).toBe(0.2);
    });

    it("returns planner model config when useDualModels is true", () => {
      const orch = new ConcreteOrchestrator(
        makeSettings({ useDualModels: true, plannerModel: "planner-m", plannerTemperature: 0.15 }),
        () => {}
      );
      const config = orch.publicGetPlannerConfig();
      expect(config.model).toBe("planner-m");
      expect(config.temperature).toBe(0.15);
    });

    it("falls back to main model when plannerModel is empty", () => {
      const orch = new ConcreteOrchestrator(
        makeSettings({ useDualModels: true, plannerModel: "", model: "fallback-model" }),
        () => {}
      );
      const config = orch.publicGetPlannerConfig();
      expect(config.model).toBe("fallback-model");
    });

    it("uses getOptimalTemperature when plannerTemperature is undefined", () => {
      const orch = new ConcreteOrchestrator(
        makeSettings({ useDualModels: true, plannerModel: "planner-m", plannerTemperature: undefined }),
        () => {}
      );
      const config = orch.publicGetPlannerConfig();
      expect(config.temperature).toBe(0.2);
    });

    it("uses default endpoint when none specified", () => {
      const orch = new ConcreteOrchestrator(
        makeSettings({ endpoint: "" }),
        () => {}
      );
      const config = orch.publicGetPlannerConfig();
      expect(config.endpoint).toBe("http://localhost:1234/v1");
    });
  });

  describe("getBuilderConfig", () => {
    it("returns single model config when useDualModels is false", () => {
      const config = orchestrator.publicGetBuilderConfig();
      expect(config.model).toBe("test-model");
      expect(config.temperature).toBe(0.7);
    });

    it("returns builder model config when useDualModels is true", () => {
      const orch = new ConcreteOrchestrator(
        makeSettings({ useDualModels: true, builderModel: "builder-m", builderTemperature: 0.6 }),
        () => {}
      );
      const config = orch.publicGetBuilderConfig();
      expect(config.model).toBe("builder-m");
      expect(config.temperature).toBe(0.6);
    });

    it("falls back to main model when builderModel is empty", () => {
      const orch = new ConcreteOrchestrator(
        makeSettings({ useDualModels: true, builderModel: "" }),
        () => {}
      );
      const config = orch.publicGetBuilderConfig();
      expect(config.model).toBe("test-model");
    });
  });

  describe("createLLMCompletion", () => {
    it("delegates to generateCompletion", async () => {
      mockGenerateCompletion.mockResolvedValue("response text");
      const config: LLMConfig = { endpoint: "http://test", model: "m", temperature: 0.5 };
      const result = await orchestrator.publicCreateLLMCompletion(config, "system", "user", 1024);
      expect(result).toBe("response text");
      expect(mockGenerateCompletion).toHaveBeenCalledWith(config, "system", "user", 1024);
    });

    it("propagates errors from generateCompletion", async () => {
      mockGenerateCompletion.mockRejectedValue(new Error("LLM fail"));
      const config: LLMConfig = { endpoint: "http://test", model: "m", temperature: 0.5 };
      await expect(orchestrator.publicCreateLLMCompletion(config, "s", "u", 100)).rejects.toThrow("LLM fail");
    });
  });

  describe("logging methods", () => {
    it("log calls logger.info with service name", () => {
      orchestrator.publicLog("test message", { key: "value" });
      expect(logger.info).toHaveBeenCalledWith("test message", {
        service: "ConcreteOrchestrator",
        key: "value",
      });
    });

    it("logWarn calls logger.warn with service name", () => {
      orchestrator.publicLogWarn("warning");
      expect(logger.warn).toHaveBeenCalledWith("warning", {
        service: "ConcreteOrchestrator",
      });
    });

    it("logError calls logger.error with service name", () => {
      orchestrator.publicLogError("error", { detail: "x" });
      expect(logger.error).toHaveBeenCalledWith("error", {
        service: "ConcreteOrchestrator",
        detail: "x",
      });
    });
  });
});
