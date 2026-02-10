import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../services/semantic-code-search.service", () => ({
  semanticCodeSearchService: {
    indexProject: vi.fn(),
    search: vi.fn(),
    findSimilar: vi.fn(),
    getStats: vi.fn(),
  },
}));
vi.mock("../../services/context-manager.service", () => ({
  autoContextInjectionService: {
    buildDependencyGraph: vi.fn(),
    injectContext: vi.fn(),
    getRelatedFiles: vi.fn(),
  },
}));
vi.mock("../../services/error-prevention.service", () => ({
  errorPreventionService: {
    analyzeCode: vi.fn(),
    recordError: vi.fn(),
    getPatternStats: vi.fn(),
  },
}));

import { semanticCodeSearchService } from "../../services/semantic-code-search.service";
import { autoContextInjectionService } from "../../services/context-manager.service";
import { errorPreventionService } from "../../services/error-prevention.service";
import { registerContextRoutes } from "../optimization/context.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  registerContextRoutes(router);
  app.use(router);
  return app;
}

describe("context routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("POST /context/build-graph", () => {
    it("should build dependency graph", async () => {
      const res = await request(app).post("/context/build-graph").send({
        projectId: "proj-1",
        files: [{ path: "index.ts" }],
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
      expect(autoContextInjectionService.buildDependencyGraph).toHaveBeenCalledWith("proj-1", [{ path: "index.ts" }]);
    });

    it("should return 400 for missing projectId", async () => {
      const res = await request(app).post("/context/build-graph").send({ files: [] });
      expect(res.status).toBe(400);
    });
  });

  describe("POST /context/inject", () => {
    it("should inject context", async () => {
      const mockResult = { context: "injected context" };
      vi.mocked(autoContextInjectionService.injectContext).mockReturnValue(mockResult as any);

      const res = await request(app).post("/context/inject").send({
        projectId: "proj-1",
        targetFile: "main.ts",
        files: [{ path: "utils.ts" }],
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });

    it("should return 400 for missing fields", async () => {
      const res = await request(app).post("/context/inject").send({ projectId: "proj-1" });
      expect(res.status).toBe(400);
    });
  });

  describe("GET /context/:projectId/related", () => {
    it("should return related files", async () => {
      vi.mocked(autoContextInjectionService.getRelatedFiles).mockReturnValue(["utils.ts", "types.ts"] as any);

      const res = await request(app).get("/context/proj-1/related?file=main.ts&depth=3");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ relatedFiles: ["utils.ts", "types.ts"] });
    });
  });

  describe("POST /error-prevention/analyze", () => {
    it("should analyze for errors", async () => {
      const mockResult = { risks: [] };
      vi.mocked(errorPreventionService.analyzeCode).mockReturnValue(mockResult as any);

      const res = await request(app).post("/error-prevention/analyze").send({
        projectId: "proj-1",
        files: [],
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });

    it("should return 400 for missing fields", async () => {
      const res = await request(app).post("/error-prevention/analyze").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("POST /error-prevention/record", () => {
    it("should record error", async () => {
      const res = await request(app).post("/error-prevention/record").send({
        projectId: "proj-1",
        error: { message: "TypeError" },
        filePath: "main.ts",
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
    });

    it("should return 400 for missing filePath", async () => {
      const res = await request(app).post("/error-prevention/record").send({
        projectId: "proj-1",
        error: {},
      });
      expect(res.status).toBe(400);
    });
  });

  describe("GET /error-prevention/stats", () => {
    it("should return pattern stats", async () => {
      const mockStats = { totalPatterns: 5 };
      vi.mocked(errorPreventionService.getPatternStats).mockReturnValue(mockStats as any);

      const res = await request(app).get("/error-prevention/stats");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockStats);
    });
  });

  describe("POST /semantic-search/index", () => {
    it("should index project", async () => {
      vi.mocked(semanticCodeSearchService.indexProject).mockReturnValue(42);

      const res = await request(app).post("/semantic-search/index").send({
        projectId: "proj-1",
        files: [{ path: "a.ts", content: "code" }],
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true, chunkCount: 42 });
    });

    it("should return 400 for missing projectId", async () => {
      const res = await request(app).post("/semantic-search/index").send({ files: [] });
      expect(res.status).toBe(400);
    });
  });

  describe("GET /semantic-search/:projectId", () => {
    it("should search code", async () => {
      const mockResults = [{ path: "a.ts", score: 0.9 }];
      vi.mocked(semanticCodeSearchService.search).mockReturnValue(mockResults as any);

      const res = await request(app).get("/semantic-search/proj-1?q=function&limit=5");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResults);
    });
  });

  describe("POST /semantic-search/:projectId/similar", () => {
    it("should find similar code", async () => {
      const mockResults = [{ path: "b.ts", score: 0.8 }];
      vi.mocked(semanticCodeSearchService.findSimilar).mockReturnValue(mockResults as any);

      const res = await request(app).post("/semantic-search/proj-1/similar").send({
        code: "function foo() {}",
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResults);
    });

    it("should return 400 for missing code", async () => {
      const res = await request(app).post("/semantic-search/proj-1/similar").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /semantic-search/:projectId/stats", () => {
    it("should return search stats", async () => {
      const mockStats = { totalChunks: 100 };
      vi.mocked(semanticCodeSearchService.getStats).mockReturnValue(mockStats as any);

      const res = await request(app).get("/semantic-search/proj-1/stats");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockStats);
    });

    it("should return message when no index found", async () => {
      vi.mocked(semanticCodeSearchService.getStats).mockReturnValue(null as any);

      const res = await request(app).get("/semantic-search/proj-1/stats");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ message: "No index found" });
    });
  });
});
