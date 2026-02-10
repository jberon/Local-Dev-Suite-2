import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../db", () => ({ db: null }));
vi.mock("./logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import {
  CircuitBreaker,
  CircuitBreakerRegistry,
  CircuitOpenError,
} from "./circuit-breaker";

describe("CircuitBreaker", () => {
  let cb: CircuitBreaker;

  beforeEach(() => {
    cb = new CircuitBreaker({ failureThreshold: 3, successThreshold: 2, timeout: 5000 });
  });

  it("starts in closed state", () => {
    expect(cb.getState()).toBe("closed");
    expect(cb.isAvailable()).toBe(true);
  });

  it("remains closed after successes", () => {
    cb.onSuccess();
    cb.onSuccess();
    expect(cb.getState()).toBe("closed");
  });

  it("opens after reaching failure threshold", () => {
    cb.onFailure();
    cb.onFailure();
    expect(cb.getState()).toBe("closed");
    cb.onFailure();
    expect(cb.getState()).toBe("open");
  });

  it("is unavailable when open and timeout not elapsed", () => {
    cb.onFailure();
    cb.onFailure();
    cb.onFailure();
    expect(cb.isAvailable()).toBe(false);
  });

  it("transitions to half-open after timeout", () => {
    vi.useFakeTimers();
    cb.onFailure();
    cb.onFailure();
    cb.onFailure();
    expect(cb.getState()).toBe("open");

    vi.advanceTimersByTime(5000);
    expect(cb.isAvailable()).toBe(true);
    expect(cb.getState()).toBe("half-open");
    vi.useRealTimers();
  });

  it("closes from half-open after success threshold", () => {
    vi.useFakeTimers();
    cb.onFailure();
    cb.onFailure();
    cb.onFailure();
    vi.advanceTimersByTime(5000);
    cb.isAvailable();

    cb.onSuccess();
    expect(cb.getState()).toBe("half-open");
    cb.onSuccess();
    expect(cb.getState()).toBe("closed");
    vi.useRealTimers();
  });

  it("reopens from half-open on failure", () => {
    vi.useFakeTimers();
    cb.onFailure();
    cb.onFailure();
    cb.onFailure();
    vi.advanceTimersByTime(5000);
    cb.isAvailable();

    cb.onFailure();
    expect(cb.getState()).toBe("open");
    vi.useRealTimers();
  });

  it("resets failures on success in closed state", () => {
    cb.onFailure();
    cb.onFailure();
    cb.onSuccess();
    const stats = cb.getStats();
    expect(stats.failures).toBe(0);
  });

  it("reset() restores initial state", () => {
    cb.onFailure();
    cb.onFailure();
    cb.onFailure();
    cb.reset();
    expect(cb.getState()).toBe("closed");
    expect(cb.getStats().failures).toBe(0);
    expect(cb.getStats().successes).toBe(0);
    expect(cb.getStats().lastFailureTime).toBe(0);
  });

  it("getStats returns correct structure", () => {
    const stats = cb.getStats();
    expect(stats).toEqual({
      state: "closed",
      failures: 0,
      successes: 0,
      lastFailureTime: 0,
      timeout: 5000,
    });
  });

  describe("execute", () => {
    it("returns result on success", async () => {
      const result = await cb.execute(() => Promise.resolve(42));
      expect(result).toBe(42);
      expect(cb.getStats().failures).toBe(0);
    });

    it("rethrows error and records failure", async () => {
      const error = new Error("fail");
      await expect(cb.execute(() => Promise.reject(error))).rejects.toThrow("fail");
      expect(cb.getStats().failures).toBe(1);
    });

    it("throws CircuitOpenError when circuit is open", async () => {
      cb.onFailure();
      cb.onFailure();
      cb.onFailure();
      await expect(cb.execute(() => Promise.resolve("ok"))).rejects.toThrow(CircuitOpenError);
    });
  });

  describe("onStateChange callback", () => {
    it("fires when state changes", () => {
      const onChange = vi.fn();
      const breaker = new CircuitBreaker({
        failureThreshold: 2,
        successThreshold: 1,
        timeout: 1000,
        onStateChange: onChange,
      });
      breaker.onFailure();
      breaker.onFailure();
      expect(onChange).toHaveBeenCalledWith("closed", "open");
    });
  });

  describe("loadPersistedState", () => {
    it("loads open state", async () => {
      await cb.loadPersistedState({ failures: 5, lastFailure: 1000, state: "open" });
      expect(cb.getState()).toBe("open");
      expect(cb.getStats().failures).toBe(5);
    });

    it("loads halfOpen as half-open", async () => {
      await cb.loadPersistedState({ failures: 2, lastFailure: 500, state: "halfOpen" });
      expect(cb.getState()).toBe("half-open");
    });

    it("loads closed state", async () => {
      await cb.loadPersistedState({ failures: 0, lastFailure: 0, state: "closed" });
      expect(cb.getState()).toBe("closed");
    });

    it("ignores unknown state values", async () => {
      await cb.loadPersistedState({ failures: 1, lastFailure: 100, state: "unknown" });
      expect(cb.getState()).toBe("closed");
    });
  });
});

describe("CircuitBreakerRegistry", () => {
  let registry: CircuitBreakerRegistry;

  beforeEach(() => {
    registry = new CircuitBreakerRegistry({ failureThreshold: 2, successThreshold: 1, timeout: 1000 });
  });

  it("starts empty", () => {
    expect(registry.size).toBe(0);
  });

  it("creates breakers on demand", () => {
    expect(registry.canExecute("model-a")).toBe(true);
    expect(registry.size).toBe(1);
  });

  it("tracks circuit state per key", () => {
    expect(registry.getCircuitState("model-a")).toBe("closed");
    registry.recordFailure("model-a");
    registry.recordFailure("model-a");
    expect(registry.getCircuitState("model-a")).toBe("open");
    expect(registry.getCircuitState("model-b")).toBe("closed");
  });

  it("recordSuccess resets failures", () => {
    registry.recordFailure("k");
    registry.recordSuccess("k");
    const status = registry.getStatus();
    const entry = status.find((s) => s.modelId === "k");
    expect(entry?.failures).toBe(0);
  });

  it("isOpen returns true when circuit is open", () => {
    registry.recordFailure("x");
    registry.recordFailure("x");
    expect(registry.isOpen("x")).toBe(true);
  });

  it("resetCircuit resets a specific breaker", () => {
    registry.recordFailure("x");
    registry.recordFailure("x");
    registry.resetCircuit("x");
    expect(registry.getCircuitState("x")).toBe("closed");
  });

  it("resetCircuit does nothing for unknown key", () => {
    registry.resetCircuit("nonexistent");
    expect(registry.size).toBe(0);
  });

  it("reset removes breaker entirely", () => {
    registry.canExecute("x");
    expect(registry.size).toBe(1);
    registry.reset("x");
    expect(registry.size).toBe(0);
  });

  it("clear removes all breakers", () => {
    registry.canExecute("a");
    registry.canExecute("b");
    registry.clear();
    expect(registry.size).toBe(0);
  });

  it("getStatus returns array of status entries", () => {
    registry.recordFailure("m1");
    registry.recordFailure("m1");
    registry.recordSuccess("m2");

    const status = registry.getStatus();
    expect(status).toHaveLength(2);

    const m1 = status.find((s) => s.modelId === "m1");
    expect(m1?.isOpen).toBe(true);
    expect(m1?.state).toBe("open");

    const m2 = status.find((s) => s.modelId === "m2");
    expect(m2?.isOpen).toBe(false);
    expect(m2?.state).toBe("closed");
  });

  it("getStats returns record of stats per key", () => {
    registry.recordFailure("a");
    const stats = registry.getStats();
    expect(stats["a"]).toBeDefined();
    expect(stats["a"].state).toBe("closed");
    expect(stats["a"].failures).toBe(1);
  });

  it("saveState does not throw when db is null", async () => {
    registry.recordFailure("x");
    await expect(registry.saveState()).resolves.toBeUndefined();
  });

  it("loadState does not throw when db is null", async () => {
    await expect(registry.loadState()).resolves.toBeUndefined();
  });
});

describe("CircuitOpenError", () => {
  it("is an instance of Error with name CircuitOpenError", () => {
    const err = new CircuitOpenError("circuit open");
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe("CircuitOpenError");
    expect(err.message).toBe("circuit open");
  });
});
