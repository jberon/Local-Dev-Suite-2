import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));

import { generationTracker } from "../generation-tracker.service";

describe("GenerationTrackerService", () => {
  const service = generationTracker;

  beforeEach(() => {
    service.destroy();
  });

  it("should return idle status for unknown project", () => {
    const status = service.getStatus("unknown");
    expect(status.projectId).toBe("unknown");
    expect(status.status).toBe("idle");
    expect(status.phase).toBeNull();
    expect(status.startedAt).toBeNull();
  });

  it("should start a generation", () => {
    service.start("proj-1", "build a todo app");
    const status = service.getStatus("proj-1");
    expect(status.status).toBe("generating");
    expect(status.phase).toBe("Starting...");
    expect(status.prompt).toBe("build a todo app");
    expect(status.startedAt).not.toBeNull();
  });

  it("should truncate long prompts", () => {
    const longPrompt = "a".repeat(300);
    service.start("proj-2", longPrompt);
    const status = service.getStatus("proj-2");
    expect(status.prompt!.length).toBe(200);
  });

  it("should update phase", () => {
    service.start("proj-3", "test");
    service.updatePhase("proj-3", "Generating files...");
    const status = service.getStatus("proj-3");
    expect(status.phase).toBe("Generating files...");
  });

  it("should not crash when updating phase for unknown project", () => {
    service.updatePhase("unknown", "phase");
    const status = service.getStatus("unknown");
    expect(status.phase).toBeNull();
  });

  it("should complete a generation", () => {
    service.start("proj-4", "test");
    service.complete("proj-4");
    const status = service.getStatus("proj-4");
    expect(status.status).toBe("completed");
    expect(status.completedAt).not.toBeNull();
    expect(status.phase).toBeNull();
  });

  it("should fail a generation", () => {
    service.start("proj-5", "test");
    service.fail("proj-5", "API timeout");
    const status = service.getStatus("proj-5");
    expect(status.status).toBe("error");
    expect(status.error).toBe("API timeout");
    expect(status.completedAt).not.toBeNull();
  });

  it("should return all statuses", () => {
    service.start("proj-6", "test1");
    service.start("proj-7", "test2");
    const all = service.getAllStatuses();
    expect(all.length).toBe(2);
  });

  it("should return active count", () => {
    service.start("proj-8", "test1");
    service.start("proj-9", "test2");
    service.complete("proj-9");
    expect(service.getActiveCount()).toBe(1);
  });

  it("should clean up on destroy", () => {
    service.start("proj-10", "test");
    service.destroy();
    expect(service.getAllStatuses().length).toBe(0);
  });
});
