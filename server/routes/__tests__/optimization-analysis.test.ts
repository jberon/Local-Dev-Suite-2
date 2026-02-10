import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));
vi.mock("../../services/bundle-optimizer.service", () => ({
  bundleOptimizerService: {
    analyzeBundle: vi.fn(),
    getSizeBreakdown: vi.fn(),
    estimateBundleSize: vi.fn(),
  },
}));
vi.mock("../../services/test-coverage.service", () => ({
  testCoverageService: {
    analyzeCoverage: vi.fn(),
    generateTestTemplate: vi.fn(),
  },
}));
vi.mock("../../services/accessibility-checker.service", () => ({
  accessibilityCheckerService: {
    checkAccessibility: vi.fn(),
    checkSingleFile: vi.fn(),
  },
}));
vi.mock("../../services/code-deduplication.service", () => ({
  codeDeduplicationService: {
    findDuplicates: vi.fn(),
  },
}));
vi.mock("../../services/api-contract-validation.service", () => ({
  apiContractValidationService: {
    validateContracts: vi.fn(),
  },
}));
vi.mock("../../services/import-optimizer.service", () => ({
  importOptimizerService: {
    optimizeImports: vi.fn(),
  },
}));
vi.mock("../../services/dependency-health.service", () => ({
  dependencyHealthService: {
    analyzePackageJson: vi.fn(),
  },
}));

import { bundleOptimizerService } from "../../services/bundle-optimizer.service";
import { testCoverageService } from "../../services/test-coverage.service";
import { accessibilityCheckerService } from "../../services/accessibility-checker.service";
import { codeDeduplicationService } from "../../services/code-deduplication.service";
import { apiContractValidationService } from "../../services/api-contract-validation.service";
import { importOptimizerService } from "../../services/import-optimizer.service";
import { dependencyHealthService } from "../../services/dependency-health.service";
import { registerAnalysisRoutes } from "../optimization/analysis.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  registerAnalysisRoutes(router);
  app.use(router);
  return app;
}

describe("analysis routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("POST /bundle/analyze", () => {
    it("should analyze bundle", async () => {
      const mockResult = { totalSize: 1024, suggestions: [] };
      vi.mocked(bundleOptimizerService.analyzeBundle).mockResolvedValue(mockResult as any);

      const res = await request(app).post("/bundle/analyze").send({ files: [{ path: "index.ts" }] });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });

    it("should return 400 for invalid body", async () => {
      const res = await request(app).post("/bundle/analyze").send({ notFiles: true });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid request");
    });
  });

  describe("POST /bundle/size-breakdown", () => {
    it("should return size breakdown", async () => {
      const mockBreakdown = { categories: [] };
      vi.mocked(bundleOptimizerService.getSizeBreakdown).mockReturnValue(mockBreakdown as any);

      const res = await request(app).post("/bundle/size-breakdown").send({ files: [] });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockBreakdown);
    });
  });

  describe("POST /bundle/estimate-size", () => {
    it("should estimate bundle size", async () => {
      vi.mocked(bundleOptimizerService.estimateBundleSize).mockReturnValue(2048);

      const res = await request(app).post("/bundle/estimate-size").send({ dependencies: ["react"] });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ estimatedSize: 2048, estimatedKB: 2 });
    });

    it("should return 400 for missing dependencies", async () => {
      const res = await request(app).post("/bundle/estimate-size").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("POST /coverage/analyze", () => {
    it("should analyze coverage", async () => {
      const mockResult = { coverage: 85 };
      vi.mocked(testCoverageService.analyzeCoverage).mockResolvedValue(mockResult as any);

      const res = await request(app).post("/coverage/analyze").send({ files: [] });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });
  });

  describe("POST /coverage/generate-template", () => {
    it("should generate test template", async () => {
      vi.mocked(testCoverageService.generateTestTemplate).mockReturnValue("test code");

      const res = await request(app).post("/coverage/generate-template").send({
        functionName: "myFunc",
        importPath: "./myFunc",
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ template: "test code" });
    });

    it("should return 400 for missing required fields", async () => {
      const res = await request(app).post("/coverage/generate-template").send({ functionName: "myFunc" });
      expect(res.status).toBe(400);
    });
  });

  describe("POST /accessibility/check", () => {
    it("should check accessibility", async () => {
      const mockResult = { issues: [] };
      vi.mocked(accessibilityCheckerService.checkAccessibility).mockResolvedValue(mockResult as any);

      const res = await request(app).post("/accessibility/check").send({ files: [] });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });
  });

  describe("POST /accessibility/check-file", () => {
    it("should check single file", async () => {
      vi.mocked(accessibilityCheckerService.checkSingleFile).mockReturnValue([]);

      const res = await request(app).post("/accessibility/check-file").send({
        content: "<div>hello</div>",
        filePath: "test.tsx",
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ issues: [] });
    });

    it("should return 400 for missing fields", async () => {
      const res = await request(app).post("/accessibility/check-file").send({ content: "test" });
      expect(res.status).toBe(400);
    });
  });

  describe("POST /deduplication/analyze", () => {
    it("should find duplicates", async () => {
      const mockResult = { duplicates: [] };
      vi.mocked(codeDeduplicationService.findDuplicates).mockResolvedValue(mockResult as any);

      const res = await request(app).post("/deduplication/analyze").send({ files: [] });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });
  });

  describe("POST /contracts/validate", () => {
    it("should validate contracts", async () => {
      const mockResult = { valid: true };
      vi.mocked(apiContractValidationService.validateContracts).mockResolvedValue(mockResult as any);

      const res = await request(app).post("/contracts/validate").send({ files: [] });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });
  });

  describe("POST /imports/analyze", () => {
    it("should analyze imports", async () => {
      const mockResult = { optimized: [] };
      vi.mocked(importOptimizerService.optimizeImports).mockResolvedValue(mockResult as any);

      const res = await request(app).post("/imports/analyze").send({ files: [] });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });
  });

  describe("POST /imports/optimize", () => {
    it("should optimize imports", async () => {
      const mockResult = { optimized: [] };
      vi.mocked(importOptimizerService.optimizeImports).mockResolvedValue(mockResult as any);

      const res = await request(app).post("/imports/optimize").send({ files: [] });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockResult);
    });
  });

  describe("POST /dependency-health/analyze", () => {
    it("should analyze dependency health", async () => {
      const mockReport = { healthy: true };
      vi.mocked(dependencyHealthService.analyzePackageJson).mockResolvedValue(mockReport as any);

      const res = await request(app).post("/dependency-health/analyze").send({ packageJson: {} });
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockReport);
    });
  });
});
