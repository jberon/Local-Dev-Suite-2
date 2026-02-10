import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { AgentEventBus } from "../agent-event-bus";

describe("AgentEventBus", () => {
  let bus: AgentEventBus;

  beforeEach(() => {
    bus = new AgentEventBus();
  });

  it("should add events and retrieve them", () => {
    bus.addEvent("p1", "Project 1", "queued", "Job queued");
    const events = bus.getEvents();
    expect(events).toHaveLength(1);
    expect(events[0].projectId).toBe("p1");
    expect(events[0].type).toBe("queued");
    expect(events[0].message).toBe("Job queued");
  });

  it("should assign unique ids to events", () => {
    bus.addEvent("p1", "P1", "queued", "msg1");
    bus.addEvent("p1", "P1", "started", "msg2");
    const events = bus.getEvents();
    expect(events[0].id).not.toBe(events[1].id);
  });

  it("should include metadata in events", () => {
    bus.addEvent("p1", "P1", "progress", "50%", { progress: 50 });
    const events = bus.getEvents();
    expect(events[0].metadata).toEqual({ progress: 50 });
  });

  it("should filter events by sinceTimestamp", () => {
    const before = Date.now() - 1000;
    bus.addEvent("p1", "P1", "queued", "old");
    const after = Date.now() + 1;
    bus.addEvent("p1", "P1", "started", "new");
    const events = bus.getEvents(after);
    expect(events.length).toBeLessThanOrEqual(1);
  });

  it("should filter events by projectId", () => {
    bus.addEvent("p1", "P1", "queued", "msg1");
    bus.addEvent("p2", "P2", "queued", "msg2");
    bus.addEvent("p1", "P1", "started", "msg3");
    const events = bus.getEvents(undefined, "p1");
    expect(events).toHaveLength(2);
    expect(events.every(e => e.projectId === "p1")).toBe(true);
  });

  it("should respect limit parameter", () => {
    for (let i = 0; i < 10; i++) {
      bus.addEvent("p1", "P1", "progress", `msg${i}`);
    }
    const events = bus.getEvents(undefined, undefined, 3);
    expect(events).toHaveLength(3);
  });

  it("should emit event:new when adding events", () => {
    const listener = vi.fn();
    bus.on("event:new", listener);
    bus.addEvent("p1", "P1", "queued", "test");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0].projectId).toBe("p1");
  });

  it("should support on/off for event listeners", () => {
    const listener = vi.fn();
    bus.on("event:new", listener);
    bus.addEvent("p1", "P1", "queued", "test1");
    expect(listener).toHaveBeenCalledTimes(1);

    bus.off("event:new", listener);
    bus.addEvent("p1", "P1", "queued", "test2");
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("should proxy emit to the typed emitter", () => {
    const listener = vi.fn();
    bus.on("stats:update", listener);
    bus.emit("stats:update", { totalJobs: 5 } as any);
    expect(listener).toHaveBeenCalledWith({ totalJobs: 5 });
  });
});
