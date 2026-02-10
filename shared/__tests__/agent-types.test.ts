import { describe, it, expect } from "vitest";

import {
  AGENT_PROMPT_TEMPLATES,
  type AgentJob,
  type AgentJobStatus,
  type AgentEvent,
  type AgentEventType,
  type ResourceInfo,
  type QueueStats,
  type GenerationStatus,
  type ProjectSummary,
  type PoolModelInfo,
  type PoolStats,
  type AgentQueueEventMap,
  type AgentQueueEventType,
  type SSEMessageType,
  type SSEMessage,
  type InitialStateData,
  type AgentPromptTemplate,
} from "../agent-types";

describe("AGENT_PROMPT_TEMPLATES", () => {
  it("is a non-empty array", () => {
    expect(Array.isArray(AGENT_PROMPT_TEMPLATES)).toBe(true);
    expect(AGENT_PROMPT_TEMPLATES.length).toBeGreaterThan(0);
  });

  it("each template has required fields", () => {
    for (const template of AGENT_PROMPT_TEMPLATES) {
      expect(template.id).toBeDefined();
      expect(typeof template.id).toBe("string");
      expect(template.name).toBeDefined();
      expect(typeof template.name).toBe("string");
      expect(template.description).toBeDefined();
      expect(template.prompt).toBeDefined();
      expect(["auth", "api", "ui", "database", "testing", "deployment", "refactoring", "general"]).toContain(template.category);
      expect(["low", "medium", "high"]).toContain(template.complexity);
    }
  });

  it("template IDs are unique", () => {
    const ids = AGENT_PROMPT_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("includes known templates", () => {
    const ids = AGENT_PROMPT_TEMPLATES.map((t) => t.id);
    expect(ids).toContain("add-auth");
    expect(ids).toContain("create-api");
    expect(ids).toContain("add-tests");
  });
});

describe("type exports", () => {
  it("AgentJobStatus includes expected values", () => {
    const statuses: AgentJobStatus[] = ["queued", "running", "paused", "completed", "failed", "cancelled"];
    expect(statuses).toHaveLength(6);
  });

  it("AgentEventType includes expected values", () => {
    const types: AgentEventType[] = ["queued", "started", "progress", "completed", "failed", "cancelled", "knowledge_shared", "resource_warning"];
    expect(types).toHaveLength(8);
  });

  it("AgentJob type can be constructed", () => {
    const job: AgentJob = {
      id: "1",
      projectId: "p1",
      projectName: "Test",
      prompt: "Do stuff",
      status: "queued",
      priority: 5,
      queuedAt: Date.now(),
      startedAt: null,
      completedAt: null,
      slotId: null,
      model: null,
      error: null,
      tokensUsed: 0,
      streamChunks: [],
      phase: "waiting",
      estimatedTimeMs: null,
      progress: 0,
      complexityScore: 0,
      preferredModel: null,
      retryCount: 0,
      maxRetries: 3,
    };
    expect(job.id).toBe("1");
  });

  it("ResourceInfo type can be constructed", () => {
    const info: ResourceInfo = {
      totalMemoryGB: 16,
      freeMemoryGB: 8,
      cpuCores: 8,
      cpuUsagePercent: 50,
      maxConcurrentAgents: 4,
      currentConcurrentAgents: 2,
      queuedAgents: 1,
      modelSlots: { total: 4, busy: 2, available: 2 },
      platform: "linux",
      arch: "x64",
    };
    expect(info.totalMemoryGB).toBe(16);
  });

  it("QueueStats type can be constructed", () => {
    const stats: QueueStats = {
      totalJobs: 10,
      runningJobs: 2,
      queuedJobs: 3,
      completedJobs: 4,
      failedJobs: 1,
      avgCompletionTimeMs: 5000,
      throughputPerHour: 12,
    };
    expect(stats.totalJobs).toBe(10);
  });

  it("GenerationStatus type can be constructed", () => {
    const status: GenerationStatus = {
      projectId: "p1",
      status: "generating",
      phase: "building",
      startedAt: Date.now(),
    };
    expect(status.status).toBe("generating");
  });
});
