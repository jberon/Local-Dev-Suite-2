import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: () => any) => fn(),
}));

vi.mock("@shared/schema", () => ({
  projectFiles: {
    id: "id",
    projectId: "projectId",
    path: "path",
    content: "content",
    language: "language",
    size: "size",
    lineCount: "lineCount",
    hash: "hash",
    summary: "summary",
    imports: "imports",
    exports: "exports",
    dependencies: "dependencies",
    createdAt: "createdAt",
    updatedAt: "updatedAt",
  },
}));

vi.mock("uuid", () => ({
  v4: vi.fn(() => "test-uuid-1234"),
}));

const mockValues = vi.fn().mockResolvedValue(undefined);
const mockInsert = vi.fn().mockReturnValue({ values: mockValues });
const mockLimit = vi.fn().mockResolvedValue([]);
const mockReturning = vi.fn().mockResolvedValue([]);
const mockWhereObj = { limit: mockLimit, orderBy: vi.fn().mockReturnValue({ limit: vi.fn().mockReturnValue({ offset: vi.fn().mockResolvedValue([]) }) }), returning: mockReturning };
const mockWhere = vi.fn().mockReturnValue(mockWhereObj);
const mockFrom = vi.fn().mockReturnValue({ where: mockWhere });
const mockSelect = vi.fn().mockReturnValue({ from: mockFrom });
const mockSetWhere = vi.fn().mockResolvedValue(undefined);
const mockSet = vi.fn().mockReturnValue({ where: mockSetWhere });
const mockUpdate = vi.fn().mockReturnValue({ set: mockSet });
const mockDeleteWhere = vi.fn().mockReturnValue({ returning: mockReturning });
const mockDelete = vi.fn().mockReturnValue({ where: mockDeleteWhere });

vi.mock("../../db", () => ({
  db: {
    insert: (...args: any[]) => mockInsert(...args),
    select: (...args: any[]) => mockSelect(...args),
    update: (...args: any[]) => mockUpdate(...args),
    delete: (...args: any[]) => mockDelete(...args),
  },
}));

import { FileStorageService } from "../file-storage.service";

describe("FileStorageService", () => {
  let service: FileStorageService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockLimit.mockResolvedValue([]);
    mockReturning.mockResolvedValue([]);
    (FileStorageService as any).instance = undefined;
    service = new FileStorageService();
  });

  describe("getInstance", () => {
    it("should return singleton", () => {
      const a = FileStorageService.getInstance();
      const b = FileStorageService.getInstance();
      expect(a).toBe(b);
    });
  });

  describe("createFile", () => {
    it("should insert file into db and return id", async () => {
      const id = await service.createFile({
        projectId: "proj-1",
        path: "src/App.tsx",
        content: "const App = () => <div/>;",
      });
      expect(id).toBe("test-uuid-1234");
      expect(mockInsert).toHaveBeenCalled();
    });
  });

  describe("upsertFile", () => {
    it("should create file when not existing", async () => {
      mockLimit.mockResolvedValueOnce([]);
      const result = await service.upsertFile({
        projectId: "proj-1",
        path: "src/index.ts",
        content: "hello",
      });
      expect(result.action).toBe("created");
    });

    it("should return unchanged when hash matches", async () => {
      const { createHash } = await import("crypto");
      const hash = createHash("sha256").update("hello").digest("hex");
      mockLimit.mockResolvedValueOnce([{ id: "existing-id", hash }]);
      const result = await service.upsertFile({
        projectId: "proj-1",
        path: "src/index.ts",
        content: "hello",
      });
      expect(result.action).toBe("unchanged");
      expect(result.id).toBe("existing-id");
    });

    it("should update when hash differs", async () => {
      mockLimit.mockResolvedValueOnce([{ id: "existing-id", hash: "old-hash" }]);
      const result = await service.upsertFile({
        projectId: "proj-1",
        path: "src/index.ts",
        content: "new content",
      });
      expect(result.action).toBe("updated");
      expect(result.id).toBe("existing-id");
    });
  });

  describe("updateFile", () => {
    it("should call update on db", async () => {
      await service.updateFile("file-1", { content: "updated" });
      expect(mockUpdate).toHaveBeenCalled();
    });
  });

  describe("getFile", () => {
    it("should return null when not found", async () => {
      mockLimit.mockResolvedValueOnce([]);
      const result = await service.getFile("nonexistent");
      expect(result).toBeNull();
    });

    it("should return file when found", async () => {
      const mockFile = { id: "file-1", path: "test.ts" };
      mockLimit.mockResolvedValueOnce([mockFile]);
      const result = await service.getFile("file-1");
      expect(result).toEqual(mockFile);
    });
  });

  describe("getFileByPath", () => {
    it("should query by projectId and path", async () => {
      mockLimit.mockResolvedValueOnce([]);
      const result = await service.getFileByPath("proj-1", "src/app.ts");
      expect(result).toBeNull();
      expect(mockSelect).toHaveBeenCalled();
    });
  });

  describe("deleteFile", () => {
    it("should call delete on db", async () => {
      await service.deleteFile("file-1");
      expect(mockDelete).toHaveBeenCalled();
    });
  });

  describe("destroy", () => {
    it("should not throw", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
