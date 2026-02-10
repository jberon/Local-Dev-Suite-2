import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));

import { sequentialBuildService } from "../sequential-build.service";

describe("SequentialBuildService", () => {
  const service = sequentialBuildService;

  beforeEach(() => {
    service.destroy();
  });

  it("should create a pipeline", () => {
    const pipeline = service.createPipeline("proj-sb-1", "build a todo app", [
      { description: "Setup schema", prompt: "Create database schema", category: "backend" },
      { description: "Create API", prompt: "Create REST API", category: "backend" },
    ]);
    expect(pipeline.id).toBeTruthy();
    expect(pipeline.projectId).toBe("proj-sb-1");
    expect(pipeline.steps.length).toBe(2);
    expect(pipeline.status).toBe("idle");
    expect(pipeline.stepsCompleted).toBe(0);
  });

  it("should get pipeline by id", () => {
    const pipeline = service.createPipeline("proj-sb-2", "test", [
      { description: "Step 1", prompt: "Do step 1", category: "general" },
    ]);
    const found = service.getPipeline(pipeline.id);
    expect(found).toBeDefined();
    expect(found!.id).toBe(pipeline.id);
  });

  it("should return undefined for unknown pipeline", () => {
    expect(service.getPipeline("unknown")).toBeUndefined();
  });

  it("should get pipeline for project", () => {
    service.createPipeline("proj-sb-3", "test", [
      { description: "Step", prompt: "prompt", category: "gen" },
    ]);
    const found = service.getPipelineForProject("proj-sb-3");
    expect(found).toBeDefined();
    expect(found!.projectId).toBe("proj-sb-3");
  });

  it("should return undefined for project without pipeline", () => {
    expect(service.getPipelineForProject("no-proj")).toBeUndefined();
  });

  it("should get next step", () => {
    const pipeline = service.createPipeline("proj-sb-4", "test", [
      { description: "Step 1", prompt: "First step", category: "gen" },
      { description: "Step 2", prompt: "Second step", category: "gen" },
    ]);
    const next = service.getNextStep(pipeline.id);
    expect(next).not.toBeNull();
    expect(next!.step.stepNumber).toBe(1);
    expect(next!.step.status).toBe("building");
    expect(next!.prompt).toContain("Step 1");
  });

  it("should return null when no more steps", () => {
    const pipeline = service.createPipeline("proj-sb-5", "test", [
      { description: "Step 1", prompt: "Only step", category: "gen" },
    ]);
    const step = service.getNextStep(pipeline.id);
    service.completeStep(pipeline.id, step!.step.id, {
      code: "completed code",
      qualityScore: 90,
      healthPassed: true,
    });
    const next = service.getNextStep(pipeline.id);
    expect(next).toBeNull();
  });

  it("should return null for unknown pipeline", () => {
    expect(service.getNextStep("unknown")).toBeNull();
  });

  it("should complete a step", () => {
    const pipeline = service.createPipeline("proj-sb-6", "test", [
      { description: "Step 1", prompt: "prompt", category: "gen" },
    ]);
    const next = service.getNextStep(pipeline.id);
    const updated = service.completeStep(pipeline.id, next!.step.id, {
      code: "output code",
      qualityScore: 85,
      healthPassed: true,
    });
    expect(updated).not.toBeNull();
    expect(updated!.stepsCompleted).toBe(1);
    expect(updated!.status).toBe("completed");
  });

  it("should return null when completing step for unknown pipeline", () => {
    expect(service.completeStep("unknown", "step-id", {
      code: "", qualityScore: 0, healthPassed: false,
    })).toBeNull();
  });

  it("should fail a step", () => {
    const pipeline = service.createPipeline("proj-sb-7", "test", [
      { description: "Step 1", prompt: "prompt", category: "gen" },
    ]);
    const next = service.getNextStep(pipeline.id);
    const updated = service.failStep(pipeline.id, next!.step.id, "compilation error");
    expect(updated).not.toBeNull();
    expect(updated!.stepsFailed).toBe(1);
    expect(updated!.status).toBe("failed");
  });

  it("should pause and resume pipeline", () => {
    const pipeline = service.createPipeline("proj-sb-8", "test", [
      { description: "Step 1", prompt: "prompt", category: "gen" },
      { description: "Step 2", prompt: "prompt2", category: "gen" },
    ]);
    service.getNextStep(pipeline.id);
    expect(service.pausePipeline(pipeline.id)).toBe(true);
    expect(service.getPipeline(pipeline.id)!.status).toBe("paused");

    expect(service.resumePipeline(pipeline.id)).toBe(true);
    expect(service.getPipeline(pipeline.id)!.status).toBe("running");
  });

  it("should return false when pausing non-running pipeline", () => {
    const pipeline = service.createPipeline("proj-sb-9", "test", [
      { description: "Step 1", prompt: "prompt", category: "gen" },
    ]);
    expect(service.pausePipeline(pipeline.id)).toBe(false);
  });

  it("should return false when resuming non-paused pipeline", () => {
    const pipeline = service.createPipeline("proj-sb-10", "test", [
      { description: "Step 1", prompt: "prompt", category: "gen" },
    ]);
    expect(service.resumePipeline(pipeline.id)).toBe(false);
  });

  it("should get pipeline progress", () => {
    const pipeline = service.createPipeline("proj-sb-11", "test", [
      { description: "Step 1", prompt: "prompt", category: "gen" },
      { description: "Step 2", prompt: "prompt2", category: "gen" },
    ]);
    const progress = service.getPipelineProgress(pipeline.id);
    expect(progress).not.toBeNull();
    expect(progress!.totalSteps).toBe(2);
    expect(progress!.completedSteps).toBe(0);
    expect(progress!.completionPercentage).toBe(0);
  });

  it("should return null for progress of unknown pipeline", () => {
    expect(service.getPipelineProgress("unknown")).toBeNull();
  });

  it("should run autonomous pipeline", async () => {
    const pipeline = service.createPipeline("proj-sb-12", "test", [
      { description: "Step 1", prompt: "build step 1", category: "gen" },
      { description: "Step 2", prompt: "build step 2", category: "gen" },
    ]);

    const executor = vi.fn().mockResolvedValue({ code: "a".repeat(100), qualityScore: 80 });
    const onComplete = vi.fn();

    const result = await service.runAutonomousPipeline(pipeline.id, executor, onComplete);
    expect(result).not.toBeNull();
    expect(result!.status).toBe("completed");
    expect(result!.stepsCompleted).toBe(2);
    expect(executor).toHaveBeenCalledTimes(2);
    expect(onComplete).toHaveBeenCalledTimes(2);
  });

  it("should fail autonomous pipeline on quality gate failure", async () => {
    const pipeline = service.createPipeline("proj-sb-13", "test", [
      { description: "Step 1", prompt: "prompt", category: "gen" },
    ]);

    const executor = vi.fn().mockResolvedValue({ code: "short", qualityScore: 10 });
    const result = await service.runAutonomousPipeline(pipeline.id, executor);
    expect(result!.status).toBe("failed");
    expect(result!.stepsFailed).toBe(1);
  });

  it("should fail autonomous pipeline on executor error", async () => {
    const pipeline = service.createPipeline("proj-sb-14", "test", [
      { description: "Step 1", prompt: "prompt", category: "gen" },
    ]);

    const executor = vi.fn().mockRejectedValue(new Error("API down"));
    const onComplete = vi.fn();
    const result = await service.runAutonomousPipeline(pipeline.id, executor, onComplete);
    expect(result!.status).toBe("failed");
    expect(onComplete).toHaveBeenCalled();
  });

  it("should return null for autonomous pipeline with unknown id", async () => {
    const result = await service.runAutonomousPipeline("unknown", vi.fn());
    expect(result).toBeNull();
  });

  it("should get active pipelines", () => {
    service.createPipeline("proj-sb-15", "test", [
      { description: "Step", prompt: "prompt", category: "gen" },
    ]);
    const active = service.getActivePipelines();
    expect(active.length).toBeGreaterThanOrEqual(1);
  });

  it("should clean up on destroy", () => {
    service.createPipeline("proj-sb-16", "test", [
      { description: "Step", prompt: "prompt", category: "gen" },
    ]);
    service.destroy();
    expect(service.getActivePipelines().length).toBe(0);
  });
});
