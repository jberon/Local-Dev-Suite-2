import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => {
  const mockInsert = vi.fn().mockReturnValue({ values: vi.fn().mockResolvedValue(undefined) });
  const mockSelect = vi.fn().mockReturnValue({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({
        limit: vi.fn().mockResolvedValue([]),
      }),
    }),
  });
  const mockUpdate = vi.fn().mockReturnValue({
    set: vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    }),
  });
  return {
    db: {
      insert: mockInsert,
      select: mockSelect,
      update: mockUpdate,
    },
  };
});
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), getAll: vi.fn(() => []), shutdown: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: () => any) => fn(),
}));
vi.mock("@shared/schema", () => ({
  generationPipelines: {
    id: "id",
    projectId: "projectId",
    status: "status",
  },
  generationChunks: {
    pipelineId: "pipelineId",
    status: "status",
  },
}));
vi.mock("uuid", () => ({
  v4: vi.fn(() => "test-uuid"),
}));
vi.mock("drizzle-orm", async () => {
  const actual = await vi.importActual("drizzle-orm");
  return {
    ...actual,
    eq: vi.fn((...args: any[]) => args),
    and: vi.fn((...args: any[]) => args),
    sql: vi.fn(),
  };
});
vi.mock("../chunk.service", () => ({
  chunkService: {
    createChunk: vi.fn().mockResolvedValue(undefined),
    getPipelineChunks: vi.fn().mockResolvedValue([]),
    getNextPendingChunk: vi.fn().mockResolvedValue(null),
    updateChunkStatus: vi.fn().mockResolvedValue(undefined),
    getParallelReadyChunks: vi.fn().mockResolvedValue([]),
    incrementRetry: vi.fn().mockResolvedValue(undefined),
  },
}));

import { PipelineService } from "../pipeline.service";
import { db } from "../../db";

describe("PipelineService", () => {
  let service: PipelineService;

  beforeEach(() => {
    vi.clearAllMocks();
    (PipelineService as any).instance = undefined;
    service = PipelineService.getInstance();
  });

  it("should return the same instance via getInstance", () => {
    const a = PipelineService.getInstance();
    const b = PipelineService.getInstance();
    expect(a).toBe(b);
  });

  it("should create a pipeline", async () => {
    const id = await service.createPipeline("proj-1", "Test Pipeline", "build app", [
      { title: "chunk1", type: "setup", prompt: "setup project", order: 1, dependencies: [] } as any,
    ]);
    expect(id).toBe("test-uuid");
    expect(db!.insert).toHaveBeenCalled();
  });

  it("should create pipeline with config", async () => {
    const id = await service.createPipeline("proj-1", "Test", "prompt", [], {
      parallelism: 2,
      stopOnError: true,
      autoRetry: false,
    });
    expect(id).toBe("test-uuid");
  });

  it("should get pipeline", async () => {
    const pipeline = await service.getPipeline("test-id");
    expect(db!.select).toHaveBeenCalled();
  });

  it("should get project pipelines", async () => {
    const result = await service.getProjectPipelines("proj-1");
    expect(db!.select).toHaveBeenCalled();
  });

  it("should start pipeline", async () => {
    await service.startPipeline("test-id");
    expect(db!.update).toHaveBeenCalled();
  });

  it("should pause pipeline", async () => {
    await service.pausePipeline("test-id");
    expect(db!.update).toHaveBeenCalled();
  });

  it("should resume pipeline", async () => {
    await service.resumePipeline("test-id");
    expect(db!.update).toHaveBeenCalled();
  });

  it("should cancel pipeline", async () => {
    await service.cancelPipeline("test-id");
    expect(db!.update).toHaveBeenCalledTimes(2);
  });

  it("should call destroy without error", () => {
    expect(() => service.destroy()).not.toThrow();
  });

  it("should get next executable chunk", async () => {
    const chunk = await service.getNextExecutableChunk("pipeline-1");
    expect(chunk).toBeNull();
  });
});
