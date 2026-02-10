import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { TypedAgentEmitter } from "../typed-emitter";
import type { AgentJob, AgentEvent, QueueStats, ResourceInfo } from "@shared/agent-types";

describe("TypedAgentEmitter", () => {
  let emitter: TypedAgentEmitter;

  beforeEach(() => {
    emitter = new TypedAgentEmitter();
  });

  it("should emit and receive job:update events", () => {
    const listener = vi.fn();
    const job = { id: "j1", status: "running" } as AgentJob;
    emitter.on("job:update", listener);
    emitter.emit("job:update", job);
    expect(listener).toHaveBeenCalledWith(job);
  });

  it("should emit and receive stats:update events", () => {
    const listener = vi.fn();
    const stats = { totalJobs: 10 } as QueueStats;
    emitter.on("stats:update", listener);
    emitter.emit("stats:update", stats);
    expect(listener).toHaveBeenCalledWith(stats);
  });

  it("should emit and receive resource:update events", () => {
    const listener = vi.fn();
    const resource = { cpuCores: 8 } as ResourceInfo;
    emitter.on("resource:update", listener);
    emitter.emit("resource:update", resource);
    expect(listener).toHaveBeenCalledWith(resource);
  });

  it("should emit and receive event:new events", () => {
    const listener = vi.fn();
    const event = { id: "evt1", type: "queued" } as AgentEvent;
    emitter.on("event:new", listener);
    emitter.emit("event:new", event);
    expect(listener).toHaveBeenCalledWith(event);
  });

  it("should remove listeners with off", () => {
    const listener = vi.fn();
    emitter.on("job:update", listener);
    emitter.off("job:update", listener);
    emitter.emit("job:update", { id: "j1" } as AgentJob);
    expect(listener).not.toHaveBeenCalled();
  });

  it("should support multiple listeners for the same event", () => {
    const listener1 = vi.fn();
    const listener2 = vi.fn();
    emitter.on("job:update", listener1);
    emitter.on("job:update", listener2);
    emitter.emit("job:update", { id: "j1" } as AgentJob);
    expect(listener1).toHaveBeenCalled();
    expect(listener2).toHaveBeenCalled();
  });

  it("should not throw when emitting with no listeners", () => {
    expect(() => emitter.emit("job:update", { id: "j1" } as AgentJob)).not.toThrow();
  });
});
