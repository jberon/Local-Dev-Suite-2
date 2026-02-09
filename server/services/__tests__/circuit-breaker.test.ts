import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { CircuitBreakerService } from "../agent-queue/circuit-breaker";

describe("CircuitBreakerService", () => {
  let cb: CircuitBreakerService;

  beforeEach(() => {
    cb = new CircuitBreakerService();
  });

  it("should start in closed state", () => {
    expect(cb.isOpen("model-a")).toBe(false);
  });

  it("should open after threshold failures", () => {
    for (let i = 0; i < 5; i++) {
      cb.recordFailure("model-a");
    }
    expect(cb.isOpen("model-a")).toBe(true);
  });

  it("should not be open after recording success", () => {
    cb.recordFailure("model-a");
    cb.recordSuccess("model-a");
    expect(cb.isOpen("model-a")).toBe(false);
  });

  it("should reset failures on success", () => {
    cb.recordFailure("model-a");
    cb.recordFailure("model-a");
    cb.recordSuccess("model-a");
    expect(cb.isOpen("model-a")).toBe(false);
  });

  it("should track different models independently", () => {
    for (let i = 0; i < 5; i++) {
      cb.recordFailure("model-a");
    }
    expect(cb.isOpen("model-a")).toBe(true);
    expect(cb.isOpen("model-b")).toBe(false);
  });

  it("should return status for all models", () => {
    cb.recordFailure("model-a");
    cb.recordFailure("model-b");
    const status = cb.getStatus();
    expect(status).toBeDefined();
    expect(status.length).toBe(2);
  });

  it("should reset a specific model", () => {
    cb.recordFailure("model-a");
    cb.reset("model-a");
    expect(cb.isOpen("model-a")).toBe(false);
    expect(cb.getStatus().length).toBe(0);
  });
});
