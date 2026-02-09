import { describe, it, expect, vi, beforeEach } from "vitest";
import { EventEmitter } from "events";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock("../generation-tracker.service", () => ({
  generationTracker: { start: vi.fn(), complete: vi.fn(), fail: vi.fn(), updatePhase: vi.fn() },
}));
vi.mock("../model-pool-manager.service", () => ({
  modelPoolManager: {
    checkout: vi.fn(() => Promise.resolve(null)),
    releaseSlot: vi.fn(),
    getStats: vi.fn(() => ({ totalSlots: 4, busySlots: 0, availableSlots: 4 })),
  },
}));
vi.mock("../knowledge-sharing.service", () => ({
  knowledgeSharing: { recordFromCompletion: vi.fn(), getSummaryForPrompt: vi.fn(() => null) },
}));
vi.mock("../agent-queue/agent-event-bus", () => {
  return {
    AgentEventBus: class MockAgentEventBus {
      on = vi.fn();
      off = vi.fn();
      emit = vi.fn();
      addEvent = vi.fn();
      getEvents = vi.fn(() => []);
    },
  };
});
vi.mock("../agent-queue/job-persistence", () => {
  return {
    JobPersistenceService: class MockJobPersistenceService {
      persistJobToDb = vi.fn(() => Promise.resolve());
      loadJobsFromDb = vi.fn(() => Promise.resolve([]));
    },
  };
});
vi.mock("../agent-queue/execution-engine", () => {
  return {
    ExecutionEngine: class MockExecutionEngine {
      constructor() {}
      executeGeneration = vi.fn(() => Promise.resolve());
    },
  };
});
vi.mock("../agent-queue/queue-config", () => ({
  QUEUE_CONFIG: {
    memoryThresholds: { gb128: 8, gb64: 6, gb48: 4, gb32: 3, gb16: 2, default: 1 },
    defaultPriority: 5,
    maxPriority: 10,
    maxRetries: 3,
    maxStreamChunks: 100,
    streamChunkTruncateAt: 50,
    completionTimesHistory: 50,
  },
}));
vi.mock("../agent-queue/circuit-breaker", () => {
  return {
    CircuitBreakerService: class MockCircuitBreakerService {},
  };
});
vi.mock("../agent-queue/complexity-scorer", () => ({
  calculateComplexityScore: vi.fn(() => 3),
  selectModelAffinity: vi.fn(() => undefined),
}));
vi.mock("../agent-queue/dead-letter-queue", () => ({
  deadLetterQueue: { add: vi.fn(() => Promise.resolve()) },
}));
vi.mock("../agent-queue/webhook-service", () => ({
  webhookService: { fire: vi.fn(() => Promise.resolve()) },
}));
vi.mock("../agent-queue/code-verifier", () => ({
  codeVerifier: { verify: vi.fn(() => ({ valid: true })) },
}));
vi.mock("../agent-queue/cost-tracker", () => ({
  costTracker: { record: vi.fn(() => Promise.resolve()) },
}));
vi.mock("../agent-queue/change-summary", () => ({
  changeSummaryService: { generateSummary: vi.fn(() => "") },
}));

import { parallelAgentQueue } from "../parallel-agent-queue.service";

describe("ParallelAgentQueueService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (parallelAgentQueue as any).jobs.clear();
    (parallelAgentQueue as any).completionTimes = [];
    (parallelAgentQueue as any).maxConcurrentOverride = null;
    (parallelAgentQueue as any).draining = false;
  });

  it("enqueue should create a queued job", () => {
    const job = parallelAgentQueue.enqueue("proj-1", "My Project", "Build a todo app");
    expect(job).toBeDefined();
    expect(job.projectId).toBe("proj-1");
    expect(job.projectName).toBe("My Project");
    expect(job.status).toBe("queued");
    expect(job.prompt).toBe("Build a todo app");
    expect(job.id).toMatch(/^job_/);
  });

  it("enqueue should throw when project already has active job", () => {
    parallelAgentQueue.enqueue("proj-1", "My Project", "Build a todo app");
    expect(() => {
      parallelAgentQueue.enqueue("proj-1", "My Project", "Build another app");
    }).toThrow("Project proj-1 already has an active job");
  });

  it("cancel should mark a queued job as cancelled", () => {
    const job = parallelAgentQueue.enqueue("proj-2", "Project 2", "test prompt");
    const result = parallelAgentQueue.cancel(job.id);
    expect(result).toBe(true);

    const cancelled = parallelAgentQueue.getJob(job.id);
    expect(cancelled?.status).toBe("cancelled");
    expect(cancelled?.phase).toBe("Cancelled");
  });

  it("cancel should return false for non-existent job", () => {
    const result = parallelAgentQueue.cancel("nonexistent-id");
    expect(result).toBe(false);
  });

  it("getQueueStats should return correct stats", () => {
    parallelAgentQueue.enqueue("proj-3", "Project 3", "prompt 1");
    parallelAgentQueue.enqueue("proj-4", "Project 4", "prompt 2");

    const stats = parallelAgentQueue.getQueueStats();
    expect(stats.totalJobs).toBe(2);
    expect(stats.queuedJobs).toBe(2);
    expect(stats.runningJobs).toBe(0);
    expect(stats.completedJobs).toBe(0);
  });

  it("setMaxConcurrent should clamp value within bounds", () => {
    parallelAgentQueue.setMaxConcurrent(0);
    expect(parallelAgentQueue.getMaxConcurrentAgents()).toBe(1);

    parallelAgentQueue.setMaxConcurrent(100);
    expect(parallelAgentQueue.getMaxConcurrentAgents()).toBe(10);

    (parallelAgentQueue as any).maxConcurrentOverride = null;
  });
});
