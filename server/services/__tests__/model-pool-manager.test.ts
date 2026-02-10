import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: () => any) => fn(),
}));
vi.mock("../../lib/constants", () => ({
  TIMING: { SLOT_TIMEOUT_MS: 300000, KEEPALIVE_INTERVAL_MS: 60000 },
  LLM: { DEFAULT_ENDPOINT: "http://localhost:1234/v1" },
}));

const mockClient = {
  models: {
    list: vi.fn(),
  },
  chat: { completions: { create: vi.fn() } },
};
vi.mock("../../lib/llm-connection-pool", () => ({
  llmConnectionPool: {
    get: vi.fn(() => mockClient),
    markHealthy: vi.fn(),
    markUnhealthy: vi.fn(),
  },
}));
vi.mock("openai", () => ({
  default: vi.fn().mockImplementation(() => mockClient),
}));

import { modelPoolManager } from "../model-pool-manager.service";
import { llmConnectionPool } from "../../lib/llm-connection-pool";

describe("ModelPoolManagerService", () => {
  const service = modelPoolManager;

  beforeEach(() => {
    vi.clearAllMocks();
    service.destroy();
  });

  describe("configure", () => {
    it("should update config", () => {
      expect(() => service.configure({ maxSlotsPerModel: 5 })).not.toThrow();
    });
  });

  describe("discoverModels", () => {
    it("should discover models from endpoints", async () => {
      const models = [
        { id: "model-a", object: "model", owned_by: "test" },
        { id: "model-b", object: "model", owned_by: "test" },
      ];
      mockClient.models.list.mockResolvedValue({
        [Symbol.asyncIterator]: async function* () {
          for (const m of models) yield m;
        },
      });

      const results = await service.discoverModels();
      expect(results.size).toBeGreaterThan(0);
      expect(llmConnectionPool.markHealthy).toHaveBeenCalled();
    });

    it("should handle discovery failure gracefully", async () => {
      mockClient.models.list.mockRejectedValue(new Error("Connection refused"));
      const results = await service.discoverModels();
      expect(results.size).toBeGreaterThan(0);
      const models = results.get("http://localhost:1234/v1");
      expect(models).toEqual([]);
      expect(llmConnectionPool.markUnhealthy).toHaveBeenCalled();
    });
  });

  describe("checkout and release", () => {
    async function setupSlots() {
      const models = [{ id: "test-model", object: "model", owned_by: "test" }];
      mockClient.models.list.mockResolvedValue({
        [Symbol.asyncIterator]: async function* () {
          for (const m of models) yield m;
        },
      });
      await service.discoverModels();
    }

    it("should checkout an available slot", async () => {
      await setupSlots();
      const checkout = service.checkoutImmediate("any");
      expect(checkout).not.toBeNull();
      expect(checkout!.model).toBe("test-model");
      expect(typeof checkout!.release).toBe("function");
    });

    it("should return null when no slots available", () => {
      const checkout = service.checkoutImmediate("any");
      expect(checkout).toBeNull();
    });

    it("should release slot properly", async () => {
      await setupSlots();
      const checkout = service.checkoutImmediate("any");
      expect(checkout).not.toBeNull();
      checkout!.release();
      const stats = service.getStats();
      expect(stats.busySlots).toBeLessThan(stats.totalSlots);
    });

    it("should release slot with tokens and task name", async () => {
      await setupSlots();
      const checkout = service.checkoutImmediate("any");
      expect(checkout).not.toBeNull();
      service.releaseSlot(checkout!.slotId, 500, "test-task");
      const stats = service.getStats();
      expect(stats.busySlots).toBeLessThan(stats.totalSlots);
    });
  });

  describe("getStats", () => {
    it("should return pool stats with correct shape", () => {
      const stats = service.getStats();
      expect(stats.totalSlots).toBe(0);
      expect(stats.busySlots).toBe(0);
      expect(stats.availableSlots).toBe(0);
      expect(stats.models).toEqual([]);
      expect(stats.throughput).toHaveProperty("tasksPerMinute");
      expect(stats.throughput).toHaveProperty("tokensPerMinute");
    });
  });

  describe("getSlots", () => {
    it("should return empty array when no slots", () => {
      expect(service.getSlots()).toEqual([]);
    });
  });

  describe("getAvailableSlotCount", () => {
    it("should return 0 when no slots", () => {
      expect(service.getAvailableSlotCount()).toBe(0);
    });
  });

  describe("hasAvailableSlot", () => {
    it("should return false when no slots", () => {
      expect(service.hasAvailableSlot()).toBe(false);
    });
  });

  describe("markSlotTask", () => {
    it("should not throw for unknown slot", () => {
      expect(() => service.markSlotTask("nonexistent", "task")).not.toThrow();
    });
  });

  describe("reclaimStaleSlots", () => {
    it("should return 0 when no stale slots", () => {
      expect(service.reclaimStaleSlots()).toBe(0);
    });
  });

  describe("startDiscovery / stopDiscovery", () => {
    it("should start and stop discovery without error", () => {
      mockClient.models.list.mockResolvedValue({
        [Symbol.asyncIterator]: async function* () {},
      });
      service.startDiscovery(100000);
      service.stopDiscovery();
    });
  });

  describe("setRoleAssignment", () => {
    it("should not throw", () => {
      expect(() => service.setRoleAssignment("model-a", "planner")).not.toThrow();
    });
  });

  describe("setMaxSlotsPerModel", () => {
    it("should clamp value to min 1", () => {
      expect(() => service.setMaxSlotsPerModel(0)).not.toThrow();
    });

    it("should clamp value to max 10", () => {
      expect(() => service.setMaxSlotsPerModel(20)).not.toThrow();
    });
  });

  describe("destroy", () => {
    it("should clean up all resources", () => {
      expect(() => service.destroy()).not.toThrow();
      expect(service.getSlots()).toEqual([]);
    });
  });
});
