import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({
  db: {
    insert: vi.fn().mockReturnValue({ values: vi.fn().mockResolvedValue(undefined) }),
    select: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([]),
          orderBy: vi.fn().mockResolvedValue([]),
        }),
        orderBy: vi.fn().mockResolvedValue([]),
      }),
    }),
    update: vi.fn().mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined),
      }),
    }),
  },
}));

vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: any) => fn(),
}));

vi.mock("@shared/schema", () => ({
  generationChunks: {
    id: "id",
    pipelineId: "pipelineId",
    projectId: "projectId",
    status: "status",
    priority: "priority",
    createdAt: "createdAt",
    dependencies: "dependencies",
  },
  estimateTokens: vi.fn((text: string) => Math.ceil(text.length / 4)),
  CONTEXT_LIMITS: { small: 2048, medium: 4096, large: 8192 },
}));

vi.mock("drizzle-orm", async () => {
  const actual = await vi.importActual("drizzle-orm");
  return {
    ...actual,
    eq: vi.fn((...args: any[]) => args),
    and: vi.fn((...args: any[]) => args),
    inArray: vi.fn((...args: any[]) => args),
    asc: vi.fn((col: any) => col),
    desc: vi.fn((col: any) => col),
  };
});

vi.mock("uuid", () => ({
  v4: vi.fn(() => "test-uuid-1234"),
}));

import { ChunkService } from "../chunk.service";

describe("ChunkService", () => {
  let service: ChunkService;

  beforeEach(() => {
    vi.clearAllMocks();
    (ChunkService as any).instance = undefined;
    service = ChunkService.getInstance();
  });

  describe("getInstance", () => {
    it("should return singleton", () => {
      const a = ChunkService.getInstance();
      const b = ChunkService.getInstance();
      expect(a).toBe(b);
    });
  });

  describe("createChunk", () => {
    it("should insert a chunk and return id", async () => {
      const { db } = await import("../../db");
      const id = await service.createChunk({
        projectId: "proj1",
        type: "component",
        title: "Test Component",
        description: "A test",
        prompt: "Build a component",
        targetFiles: ["src/comp.tsx"],
      });

      expect(id).toBe("test-uuid-1234");
      expect(db!.insert).toHaveBeenCalled();
    });

    it("should use custom priority when provided", async () => {
      const { db } = await import("../../db");
      await service.createChunk({
        projectId: "proj1",
        type: "component",
        title: "Comp",
        description: "desc",
        prompt: "prompt",
        targetFiles: [],
        priority: 999,
      });

      expect(db!.insert).toHaveBeenCalled();
    });
  });

  describe("createChunks", () => {
    it("should create multiple chunks", async () => {
      const ids = await service.createChunks([
        { projectId: "p", type: "schema", title: "a", description: "d", prompt: "p", targetFiles: [] },
        { projectId: "p", type: "api", title: "b", description: "d", prompt: "p", targetFiles: [] },
      ]);

      expect(ids).toHaveLength(2);
    });
  });

  describe("getChunk", () => {
    it("should return null when not found", async () => {
      const result = await service.getChunk("nonexistent");
      expect(result).toBeNull();
    });
  });

  describe("decomposePrompt", () => {
    it("should always include architecture, component, styling and documentation chunks", () => {
      const result = service.decomposePrompt("Build a simple hello world page", "react");

      expect(result.chunks.length).toBeGreaterThanOrEqual(4);
      const types = result.chunks.map((c: any) => c.type);
      expect(types).toContain("architecture");
      expect(types).toContain("component");
      expect(types).toContain("styling");
      expect(types).toContain("documentation");
    });

    it("should add database chunk when prompt mentions database", () => {
      const result = service.decomposePrompt("Build an app with database storage and SQL", "react");
      const types = result.chunks.map((c: any) => c.type);
      expect(types).toContain("schema");
    });

    it("should add auth chunk when prompt mentions login", () => {
      const result = service.decomposePrompt("Build an app with login and user authentication", "react");
      const types = result.chunks.map((c: any) => c.type);
      expect(types).toContain("api");
    });

    it("should add testing chunk when prompt mentions test", () => {
      const result = service.decomposePrompt("Build a TDD app with testing coverage", "react");
      const types = result.chunks.map((c: any) => c.type);
      expect(types).toContain("testing");
    });

    it("should add integration chunk when prompt mentions real-time", () => {
      const result = service.decomposePrompt("Build a real-time chat messaging app", "react");
      const types = result.chunks.map((c: any) => c.type);
      expect(types).toContain("integration");
    });

    it("should return estimated total tokens", () => {
      const result = service.decomposePrompt("Simple app", "react");
      expect(result.estimatedTotalTokens).toBeGreaterThan(0);
    });

    it("should return parallel groups", () => {
      const result = service.decomposePrompt("Build a complex app with database and api", "react");
      expect(result.parallelGroups.length).toBeGreaterThan(0);
    });
  });

  describe("destroy", () => {
    it("should not throw", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
