import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/circuit-breaker", () => ({
  circuitBreakerRegistry: {
    canExecute: vi.fn().mockReturnValue(true),
    recordSuccess: vi.fn(),
    recordFailure: vi.fn(),
    getCircuitState: vi.fn().mockReturnValue("closed"),
    resetCircuit: vi.fn(),
    getStats: vi.fn(() => ({})),
  },
}));

import { ResilienceService } from "../resilience.service";
import { circuitBreakerRegistry } from "../../lib/circuit-breaker";

describe("ResilienceService", () => {
  let service: ResilienceService;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(circuitBreakerRegistry.canExecute).mockReturnValue(true);
    vi.mocked(circuitBreakerRegistry.getCircuitState).mockReturnValue("closed" as any);
    vi.mocked(circuitBreakerRegistry.getStats).mockReturnValue({});
    (ResilienceService as any).instance = undefined;
    service = ResilienceService.getInstance();
  });

  describe("getInstance", () => {
    it("should return a singleton instance", () => {
      const a = ResilienceService.getInstance();
      const b = ResilienceService.getInstance();
      expect(a).toBe(b);
    });
  });

  describe("canExecute", () => {
    it("should delegate to circuitBreakerRegistry", () => {
      const result = service.canExecute("test-key");
      expect(circuitBreakerRegistry.canExecute).toHaveBeenCalledWith("test-key");
      expect(result).toBe(true);
    });
  });

  describe("recordSuccess", () => {
    it("should delegate to circuitBreakerRegistry", () => {
      service.recordSuccess("test-key");
      expect(circuitBreakerRegistry.recordSuccess).toHaveBeenCalledWith("test-key");
    });
  });

  describe("recordFailure", () => {
    it("should delegate to circuitBreakerRegistry", () => {
      service.recordFailure("test-key", new Error("fail"));
      expect(circuitBreakerRegistry.recordFailure).toHaveBeenCalledWith("test-key");
    });
  });

  describe("getCircuitState", () => {
    it("should return circuit state from registry", () => {
      const state = service.getCircuitState("test-key");
      expect(circuitBreakerRegistry.getCircuitState).toHaveBeenCalledWith("test-key");
      expect(state).toBe("closed");
    });
  });

  describe("resetCircuit", () => {
    it("should delegate to circuitBreakerRegistry", () => {
      service.resetCircuit("test-key");
      expect(circuitBreakerRegistry.resetCircuit).toHaveBeenCalledWith("test-key");
    });
  });

  describe("calculateBackoff", () => {
    it("should return a number for attempt 1", () => {
      const delay = service.calculateBackoff(1);
      expect(typeof delay).toBe("number");
      expect(delay).toBeGreaterThanOrEqual(0);
    });

    it("should increase exponentially with attempts", () => {
      const delays: number[] = [];
      for (let i = 1; i <= 5; i++) {
        delays.push(service.calculateBackoff(i, { jitterFactor: 0 }));
      }
      expect(delays[1]).toBeGreaterThan(delays[0]);
      expect(delays[2]).toBeGreaterThan(delays[1]);
    });

    it("should cap at maxDelayMs", () => {
      const delay = service.calculateBackoff(20, { maxDelayMs: 5000, jitterFactor: 0 });
      expect(delay).toBeLessThanOrEqual(5000);
    });

    it("should apply custom config", () => {
      const delay = service.calculateBackoff(1, { baseDelayMs: 500, jitterFactor: 0 });
      expect(delay).toBe(500);
    });
  });

  describe("withRetry", () => {
    it("should return result on first successful attempt", async () => {
      const op = vi.fn().mockResolvedValue("success");
      const result = await service.withRetry(op, { retryConfig: { maxRetries: 3, baseDelayMs: 1, maxDelayMs: 10, jitterFactor: 0 } });
      expect(result).toBe("success");
      expect(op).toHaveBeenCalledTimes(1);
    });

    it("should retry on failure and eventually succeed", async () => {
      const op = vi.fn()
        .mockRejectedValueOnce(new Error("timeout"))
        .mockResolvedValue("ok");
      const result = await service.withRetry(op, { retryConfig: { maxRetries: 3, baseDelayMs: 1, maxDelayMs: 10, jitterFactor: 0 } });
      expect(result).toBe("ok");
      expect(op).toHaveBeenCalledTimes(2);
    });

    it("should throw after exhausting retries", async () => {
      const op = vi.fn().mockRejectedValue(new Error("timeout"));
      await expect(
        service.withRetry(op, { retryConfig: { maxRetries: 2, baseDelayMs: 1, maxDelayMs: 10, jitterFactor: 0 } })
      ).rejects.toThrow("timeout");
      expect(op).toHaveBeenCalledTimes(3);
    });

    it("should throw immediately for non-retryable errors", async () => {
      const op = vi.fn().mockRejectedValue(new Error("invalid api key"));
      await expect(
        service.withRetry(op, { retryConfig: { maxRetries: 3, baseDelayMs: 1, maxDelayMs: 10, jitterFactor: 0 } })
      ).rejects.toThrow("invalid api key");
      expect(op).toHaveBeenCalledTimes(1);
    });

    it("should throw when circuit breaker is open", async () => {
      vi.mocked(circuitBreakerRegistry.canExecute).mockReturnValue(false);
      const op = vi.fn().mockResolvedValue("ok");
      await expect(
        service.withRetry(op, { key: "blocked" })
      ).rejects.toThrow("Circuit breaker open");
      expect(op).not.toHaveBeenCalled();
    });

    it("should call onRetry callback", async () => {
      const onRetry = vi.fn();
      const op = vi.fn()
        .mockRejectedValueOnce(new Error("timeout"))
        .mockResolvedValue("ok");
      await service.withRetry(op, {
        retryConfig: { maxRetries: 3, baseDelayMs: 1, maxDelayMs: 10, jitterFactor: 0 },
        onRetry,
      });
      expect(onRetry).toHaveBeenCalledTimes(1);
      expect(onRetry).toHaveBeenCalledWith(1, expect.any(Error), expect.any(Number));
    });

    it("should respect custom shouldRetry", async () => {
      const op = vi.fn().mockRejectedValue(new Error("custom error"));
      const shouldRetry = vi.fn().mockReturnValue(false);
      await expect(
        service.withRetry(op, {
          retryConfig: { maxRetries: 3, baseDelayMs: 1, maxDelayMs: 10, jitterFactor: 0 },
          shouldRetry,
        })
      ).rejects.toThrow("custom error");
      expect(op).toHaveBeenCalledTimes(1);
    });
  });

  describe("withTimeout", () => {
    it("should return result when operation completes in time", async () => {
      const op = () => Promise.resolve("fast");
      const result = await service.withTimeout(op, 5000);
      expect(result).toBe("fast");
    });

    it("should reject when operation times out", async () => {
      const op = () => new Promise<string>((resolve) => setTimeout(() => resolve("slow"), 5000));
      await expect(
        service.withTimeout(op, 10, "timed out!")
      ).rejects.toThrow("timed out!");
    });

    it("should use default timeout message", async () => {
      const op = () => new Promise<string>((resolve) => setTimeout(() => resolve("slow"), 5000));
      await expect(
        service.withTimeout(op, 10)
      ).rejects.toThrow("Operation timed out after 10ms");
    });
  });

  describe("withBulkhead", () => {
    it("should execute operation within concurrency limit", async () => {
      const result = await service.withBulkhead(() => Promise.resolve("ok"), {
        key: "test-bh",
        maxConcurrent: 2,
        maxQueue: 2,
      });
      expect(result).toBe("ok");
    });

    it("should reject when bulkhead is full", async () => {
      const neverResolve = new Promise<string>(() => {});
      service.withBulkhead(() => neverResolve, { key: "full-bh", maxConcurrent: 1, maxQueue: 0 });

      await expect(
        service.withBulkhead(() => Promise.resolve("second"), { key: "full-bh", maxConcurrent: 1, maxQueue: 0 })
      ).rejects.toThrow("Bulkhead full-bh is full");
    });
  });

  describe("getStats", () => {
    it("should return stats with circuitBreakers and bulkheads", () => {
      const stats = service.getStats();
      expect(stats).toHaveProperty("circuitBreakers");
      expect(stats).toHaveProperty("bulkheads");
    });
  });

  describe("destroy", () => {
    it("should clear bulkheads without error", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
