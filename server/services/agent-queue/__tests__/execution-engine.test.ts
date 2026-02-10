import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

const mockGetActiveLLMClient = vi.fn();
vi.mock("../../../llm-client", () => ({
  getActiveLLMClient: (...args: unknown[]) => mockGetActiveLLMClient(...args),
  LLM_DEFAULTS: { maxTokens: { fullStack: 4096 } },
}));

import { ExecutionEngine, type ExecutionDelegate } from "../execution-engine";
import type { AgentJob } from "@shared/agent-types";

function makeJob(overrides: Partial<AgentJob> = {}): AgentJob {
  return {
    id: "job-1",
    projectId: "proj-1",
    projectName: "Test",
    prompt: "Build a todo app",
    status: "running",
    priority: 5,
    queuedAt: Date.now(),
    startedAt: Date.now(),
    completedAt: null,
    slotId: "slot-1",
    model: null,
    error: null,
    tokensUsed: 0,
    streamChunks: [],
    phase: "Running",
    estimatedTimeMs: null,
    progress: 0,
    complexityScore: 5,
    preferredModel: null,
    retryCount: 0,
    maxRetries: 3,
    ...overrides,
  };
}

function makeDelegate(): ExecutionDelegate {
  return {
    updateJobProgress: vi.fn(),
    completeJob: vi.fn(),
    failJob: vi.fn(),
  };
}

describe("ExecutionEngine", () => {
  let engine: ExecutionEngine;
  let delegate: ExecutionDelegate;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    delegate = makeDelegate();
    engine = new ExecutionEngine(delegate);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("getOpenAIClient", () => {
    it("should return client and model when LLM is available", () => {
      const mockClient = { chat: {} };
      mockGetActiveLLMClient.mockReturnValue({ client: mockClient, isCloud: true, provider: "openai" });
      const result = engine.getOpenAIClient();
      expect(result).not.toBeNull();
      expect(result!.client).toBe(mockClient);
      expect(result!.model).toBe("gpt-4o-mini");
    });

    it("should return local-model when not cloud", () => {
      mockGetActiveLLMClient.mockReturnValue({ client: {}, isCloud: false, provider: "local" });
      const result = engine.getOpenAIClient();
      expect(result!.model).toBe("local-model");
    });

    it("should return null when LLM client throws", () => {
      mockGetActiveLLMClient.mockImplementation(() => { throw new Error("No client"); });
      const result = engine.getOpenAIClient();
      expect(result).toBeNull();
    });
  });

  describe("parseGeneratedFiles", () => {
    it("should parse FILE markers from output", () => {
      const output = `// FILE: src/App.tsx\nconst App = () => <div/>\n// FILE: src/index.ts\nconsole.log("hi")`;
      const files = engine.parseGeneratedFiles(output);
      expect(files).toHaveLength(2);
      expect(files[0].path).toBe("src/App.tsx");
      expect(files[1].path).toBe("src/index.ts");
    });

    it("should return single file if no markers found", () => {
      const output = "const x = 1;";
      const files = engine.parseGeneratedFiles(output);
      expect(files).toHaveLength(1);
      expect(files[0].path).toBe("generated-output.tsx");
      expect(files[0].content).toBe("const x = 1;");
    });

    it("should return empty array for empty output", () => {
      const files = engine.parseGeneratedFiles("");
      expect(files).toHaveLength(0);
    });

    it("should handle whitespace-only output", () => {
      const files = engine.parseGeneratedFiles("   ");
      expect(files).toHaveLength(0);
    });
  });

  describe("executeGeneration", () => {
    it("should fall back to simulation when no LLM client", async () => {
      mockGetActiveLLMClient.mockImplementation(() => { throw new Error("No client"); });
      const job = makeJob();
      const controller = new AbortController();

      const promise = engine.executeGeneration(job, controller.signal);
      await vi.runAllTimersAsync();
      await promise;

      expect(delegate.completeJob).toHaveBeenCalledWith("job-1", expect.any(Number));
    });

    it("should stream LLM response when client is available", async () => {
      const mockStream = (async function* () {
        yield { choices: [{ delta: { content: "// FILE: test.tsx\n" } }] };
        yield { choices: [{ delta: { content: "const x = 1;" } }] };
      })();

      const mockClient = {
        chat: {
          completions: {
            create: vi.fn().mockResolvedValue(mockStream),
          },
        },
      };

      mockGetActiveLLMClient.mockReturnValue({ client: mockClient, isCloud: true, provider: "openai" });

      const job = makeJob();
      const controller = new AbortController();

      await engine.executeGeneration(job, controller.signal);

      expect(delegate.completeJob).toHaveBeenCalled();
    });
  });

  describe("simulateFallbackGeneration", () => {
    it("should complete the job after simulation phases", async () => {
      const job = makeJob();
      const controller = new AbortController();

      const promise = engine.simulateFallbackGeneration(job, controller.signal);
      await vi.runAllTimersAsync();
      await promise;

      expect(delegate.updateJobProgress).toHaveBeenCalled();
      expect(delegate.completeJob).toHaveBeenCalledWith("job-1", expect.any(Number));
    });

    it("should throw when aborted before completion", async () => {
      vi.useRealTimers();
      const job = makeJob();
      const controller = new AbortController();

      setTimeout(() => controller.abort(), 50);

      await expect(
        engine.simulateFallbackGeneration(job, controller.signal)
      ).rejects.toThrow("Generation cancelled");
    });

    it("should not complete if job status changes", async () => {
      const job = makeJob({ status: "cancelled" });
      const controller = new AbortController();

      const promise = engine.simulateFallbackGeneration(job, controller.signal);
      await vi.runAllTimersAsync();
      await promise;

      expect(delegate.completeJob).not.toHaveBeenCalled();
    });
  });

  describe("destroy", () => {
    it("should not throw", () => {
      expect(() => engine.destroy()).not.toThrow();
    });
  });
});
