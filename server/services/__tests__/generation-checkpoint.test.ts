import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));
vi.mock("uuid", () => ({
  v4: vi.fn(() => `uuid-${Math.random().toString(36).slice(2, 8)}`),
}));

import { generationCheckpointService } from "../generation-checkpoint.service";

describe("GenerationCheckpointService", () => {
  const service = generationCheckpointService;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should start a generation and return an id", () => {
    const genId = service.startGeneration("proj-cp-1");
    expect(genId).toBeTruthy();
    expect(typeof genId).toBe("string");
  });

  it("should add files to a generation", () => {
    const genId = service.startGeneration("proj-cp-2");
    service.addFile(genId, "index.ts", "console.log('hello');");
    const checkpoint = service.finishGeneration("proj-cp-2", genId, "Finish");
    expect(checkpoint).not.toBeNull();
    expect(checkpoint!.files.length).toBe(1);
    expect(checkpoint!.files[0].path).toBe("index.ts");
  });

  it("should update existing file in pending generation", () => {
    const genId = service.startGeneration("proj-cp-3");
    service.addFile(genId, "index.ts", "v1");
    service.addFile(genId, "index.ts", "v2");
    const checkpoint = service.finishGeneration("proj-cp-3", genId, "Finish");
    expect(checkpoint!.files.length).toBe(1);
    expect(checkpoint!.files[0].content).toBe("v2");
  });

  it("should finish generation and create checkpoint", () => {
    const genId = service.startGeneration("proj-cp-4");
    service.addFile(genId, "app.ts", "const x = 1;");
    const checkpoint = service.finishGeneration("proj-cp-4", genId, "V1", { prompt: "build app" });
    expect(checkpoint).not.toBeNull();
    expect(checkpoint!.name).toBe("V1");
    expect(checkpoint!.isAutoSave).toBe(false);
    expect(checkpoint!.metadata.prompt).toBe("build app");
  });

  it("should return null when finishing nonexistent generation", () => {
    const result = service.finishGeneration("proj-cp-x", "nonexistent", "Test");
    expect(result).toBeNull();
  });

  it("should cancel generation", () => {
    const genId = service.startGeneration("proj-cp-5");
    service.addFile(genId, "test.ts", "code");
    service.cancelGeneration(genId);
    const result = service.finishGeneration("proj-cp-5", genId, "After Cancel");
    expect(result).toBeNull();
  });

  it("should create manual checkpoint", () => {
    const checkpoint = service.createCheckpoint("proj-cp-6", "Manual Save", {}, [
      { path: "a.ts", content: "a", hash: "h1", createdAt: Date.now() },
    ], false);
    expect(checkpoint.isAutoSave).toBe(false);
    expect(checkpoint.name).toBe("Manual Save");
  });

  it("should get checkpoints for project", () => {
    service.createCheckpoint("proj-cp-7", "C1", {}, [], false);
    service.createCheckpoint("proj-cp-7", "C2", {}, [], true);
    const all = service.getCheckpoints("proj-cp-7");
    expect(all.length).toBe(2);
  });

  it("should filter out auto-saves", () => {
    service.createCheckpoint("proj-cp-8", "Manual", {}, [], false);
    service.createCheckpoint("proj-cp-8", "Auto", {}, [], true);
    const manual = service.getCheckpoints("proj-cp-8", { includeAutoSaves: false });
    expect(manual.length).toBe(1);
    expect(manual[0].name).toBe("Manual");
  });

  it("should limit checkpoints", () => {
    for (let i = 0; i < 5; i++) {
      service.createCheckpoint("proj-cp-9", `C${i}`, {}, [], false);
    }
    const limited = service.getCheckpoints("proj-cp-9", { limit: 2 });
    expect(limited.length).toBe(2);
  });

  it("should get specific checkpoint", () => {
    const cp = service.createCheckpoint("proj-cp-10", "Target", {}, [], false);
    const found = service.getCheckpoint("proj-cp-10", cp.id);
    expect(found).not.toBeNull();
    expect(found!.name).toBe("Target");
  });

  it("should return null for unknown checkpoint", () => {
    expect(service.getCheckpoint("proj-cp-x", "unknown")).toBeNull();
  });

  it("should get latest checkpoint", () => {
    service.createCheckpoint("proj-cp-11", "First", {}, [], false);
    vi.advanceTimersByTime(10);
    service.createCheckpoint("proj-cp-11", "Second", {}, [], false);
    const latest = service.getLatestCheckpoint("proj-cp-11");
    expect(latest).not.toBeNull();
    expect(latest!.name).toBe("Second");
  });

  it("should return null for latest when no checkpoints", () => {
    expect(service.getLatestCheckpoint("empty-proj")).toBeNull();
  });

  it("should recover from checkpoint", async () => {
    const cp = service.createCheckpoint("proj-cp-12", "Recover", {}, [
      { path: "a.ts", content: "a-content", hash: "h1", createdAt: Date.now() },
      { path: "b.ts", content: "b-content", hash: "h2", createdAt: Date.now() },
    ], false);
    const writeFn = vi.fn().mockResolvedValue(undefined);
    const result = await service.recoverFromCheckpoint("proj-cp-12", cp.id, writeFn);
    expect(result.success).toBe(true);
    expect(result.restoredFiles.length).toBe(2);
    expect(writeFn).toHaveBeenCalledTimes(2);
  });

  it("should handle recovery failure for nonexistent checkpoint", async () => {
    const writeFn = vi.fn();
    const result = await service.recoverFromCheckpoint("proj-cp-x", "unknown", writeFn);
    expect(result.success).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("should handle file write errors during recovery", async () => {
    const cp = service.createCheckpoint("proj-cp-13", "Test", {}, [
      { path: "fail.ts", content: "content", hash: "h", createdAt: Date.now() },
    ], false);
    const writeFn = vi.fn().mockRejectedValue(new Error("disk full"));
    const result = await service.recoverFromCheckpoint("proj-cp-13", cp.id, writeFn);
    expect(result.success).toBe(false);
    expect(result.errors[0]).toContain("disk full");
  });

  it("should delete checkpoint", () => {
    const cp = service.createCheckpoint("proj-cp-14", "ToDelete", {}, [], false);
    expect(service.deleteCheckpoint("proj-cp-14", cp.id)).toBe(true);
    expect(service.getCheckpoint("proj-cp-14", cp.id)).toBeNull();
  });

  it("should return false when deleting nonexistent checkpoint", () => {
    expect(service.deleteCheckpoint("proj-cp-x", "unknown")).toBe(false);
  });

  it("should clear auto-saves", () => {
    service.createCheckpoint("proj-cp-15", "Manual", {}, [], false);
    service.createCheckpoint("proj-cp-15", "Auto1", {}, [], true);
    service.createCheckpoint("proj-cp-15", "Auto2", {}, [], true);
    const deleted = service.clearAutoSaves("proj-cp-15");
    expect(deleted).toBe(2);
    const remaining = service.getCheckpoints("proj-cp-15");
    expect(remaining.length).toBe(1);
  });

  it("should return checkpoint stats", () => {
    service.createCheckpoint("proj-cp-16", "M1", {}, [
      { path: "a.ts", content: "a", hash: "h", createdAt: 100 },
    ], false);
    service.createCheckpoint("proj-cp-16", "A1", {}, [], true);
    const stats = service.getCheckpointStats("proj-cp-16");
    expect(stats.totalCheckpoints).toBe(2);
    expect(stats.manualCount).toBe(1);
    expect(stats.autoSaveCount).toBe(1);
    expect(stats.totalFiles).toBe(1);
  });

  it("should return empty stats for unknown project", () => {
    const stats = service.getCheckpointStats("unknown-proj-stats");
    expect(stats.totalCheckpoints).toBe(0);
    expect(stats.oldestCheckpoint).toBeNull();
    expect(stats.newestCheckpoint).toBeNull();
  });
});
