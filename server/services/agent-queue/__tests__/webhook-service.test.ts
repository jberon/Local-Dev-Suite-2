import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

const mockDeliver = vi.fn().mockResolvedValue(undefined);
vi.mock("../../webhook-delivery.service", () => ({
  webhookDeliveryService: {
    deliver: (...args: unknown[]) => mockDeliver(...args),
  },
}));

import { WebhookService } from "../webhook-service";
import type { AgentJob } from "@shared/agent-types";

function makeJob(overrides: Partial<AgentJob> = {}): AgentJob {
  return {
    id: "job-1",
    projectId: "proj-1",
    projectName: "Test",
    prompt: "Build something",
    status: "completed",
    priority: 5,
    queuedAt: Date.now(),
    startedAt: Date.now(),
    completedAt: Date.now(),
    slotId: null,
    model: null,
    error: null,
    tokensUsed: 100,
    streamChunks: [],
    phase: "Done",
    estimatedTimeMs: null,
    progress: 100,
    complexityScore: 3,
    preferredModel: null,
    retryCount: 0,
    maxRetries: 3,
    ...overrides,
  };
}

describe("WebhookService", () => {
  let service: WebhookService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new WebhookService();
  });

  describe("register", () => {
    it("should register a webhook and return registration", () => {
      const reg = service.register("https://example.com/hook", ["completed"]);
      expect(reg.url).toBe("https://example.com/hook");
      expect(reg.events).toEqual(["completed"]);
      expect(reg.id).toMatch(/^wh_/);
    });

    it("should register with projectId filter", () => {
      const reg = service.register("https://example.com/hook", ["completed"], "proj-1");
      expect(reg.projectId).toBe("proj-1");
    });
  });

  describe("unregister", () => {
    it("should remove a registered webhook", () => {
      const reg = service.register("https://example.com/hook", ["completed"]);
      const result = service.unregister(reg.id);
      expect(result).toBe(true);
      expect(service.getAll()).toHaveLength(0);
    });

    it("should return false for non-existent webhook", () => {
      expect(service.unregister("nonexistent")).toBe(false);
    });
  });

  describe("getAll", () => {
    it("should return all registrations", () => {
      service.register("https://a.com", ["completed"]);
      service.register("https://b.com", ["failed"]);
      expect(service.getAll()).toHaveLength(2);
    });

    it("should return a copy, not the internal array", () => {
      service.register("https://a.com", ["completed"]);
      const all = service.getAll();
      all.push({} as any);
      expect(service.getAll()).toHaveLength(1);
    });
  });

  describe("fire", () => {
    it("should deliver to matching webhooks", async () => {
      service.register("https://a.com", ["completed"]);
      const job = makeJob();
      await service.fire("completed", job);
      expect(mockDeliver).toHaveBeenCalledWith(
        "https://a.com",
        expect.objectContaining({ event: "completed" }),
        expect.objectContaining({ maxRetries: 5, jobId: "job-1" })
      );
    });

    it("should not deliver to webhooks that don't match event type", async () => {
      service.register("https://a.com", ["failed"]);
      await service.fire("completed", makeJob());
      expect(mockDeliver).not.toHaveBeenCalled();
    });

    it("should filter by projectId when set", async () => {
      service.register("https://a.com", ["completed"], "proj-1");
      service.register("https://b.com", ["completed"], "proj-2");
      await service.fire("completed", makeJob({ projectId: "proj-1" }));
      expect(mockDeliver).toHaveBeenCalledTimes(1);
      expect(mockDeliver).toHaveBeenCalledWith("https://a.com", expect.any(Object), expect.any(Object));
    });

    it("should deliver to webhooks without projectId filter", async () => {
      service.register("https://a.com", ["completed"]);
      await service.fire("completed", makeJob({ projectId: "any-project" }));
      expect(mockDeliver).toHaveBeenCalledTimes(1);
    });

    it("should not throw when delivery fails", async () => {
      mockDeliver.mockRejectedValueOnce(new Error("Network error"));
      service.register("https://a.com", ["completed"]);
      await expect(service.fire("completed", makeJob())).resolves.toBeUndefined();
    });

    it("should deliver to multiple matching webhooks", async () => {
      service.register("https://a.com", ["completed"]);
      service.register("https://b.com", ["completed", "failed"]);
      await service.fire("completed", makeJob());
      expect(mockDeliver).toHaveBeenCalledTimes(2);
    });
  });

  describe("destroy", () => {
    it("should clear registrations", () => {
      service.register("https://a.com", ["completed"]);
      service.destroy();
      expect(service.getAll()).toHaveLength(0);
    });
  });
});
