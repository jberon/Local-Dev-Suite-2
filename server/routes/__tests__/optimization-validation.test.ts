import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../services/self-validation.service", () => ({
  selfValidationService: {
    validate: vi.fn(),
    getConfig: vi.fn(),
    setConfig: vi.fn(),
    getRules: vi.fn(),
    enableRule: vi.fn(),
  },
}));
vi.mock("../../services/pattern-library.service", () => ({
  patternLibraryService: {
    addPattern: vi.fn(),
    findPatterns: vi.fn(),
    getByCategory: vi.fn(),
    getTopPatterns: vi.fn(),
    suggestPatterns: vi.fn(),
    recordUsage: vi.fn(),
  },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));

import { selfValidationService } from "../../services/self-validation.service";
import { patternLibraryService } from "../../services/pattern-library.service";
import { registerValidationRoutes } from "../optimization/validation.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  registerValidationRoutes(router);
  app.use(router);
  return app;
}

describe("validation routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("POST /validation/validate", () => {
    it("should validate code", async () => {
      vi.mocked(selfValidationService.validate).mockReturnValue({ valid: true, issues: [] } as any);

      const res = await request(app).post("/validation/validate").send({ code: "const x = 1;" });
      expect(res.status).toBe(200);
      expect(res.body.valid).toBe(true);
    });

    it("should return 400 without code", async () => {
      const res = await request(app).post("/validation/validate").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("GET /validation/config", () => {
    it("should return validation config", async () => {
      vi.mocked(selfValidationService.getConfig).mockReturnValue({ strict: true } as any);

      const res = await request(app).get("/validation/config");
      expect(res.status).toBe(200);
      expect(res.body.strict).toBe(true);
    });
  });

  describe("PUT /validation/config", () => {
    it("should update validation config", async () => {
      const res = await request(app).put("/validation/config").send({ strict: false });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(selfValidationService.setConfig).toHaveBeenCalled();
    });
  });

  describe("GET /validation/rules", () => {
    it("should return validation rules", async () => {
      vi.mocked(selfValidationService.getRules).mockReturnValue([{ id: "r1", name: "no-eval" }] as any);

      const res = await request(app).get("/validation/rules");
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
    });
  });

  describe("PUT /validation/rules/:ruleId", () => {
    it("should toggle a rule", async () => {
      const res = await request(app).put("/validation/rules/r1").send({ enabled: false });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(selfValidationService.enableRule).toHaveBeenCalledWith("r1", false);
    });

    it("should return 400 with invalid body", async () => {
      const res = await request(app).put("/validation/rules/r1").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("POST /patterns", () => {
    it("should add a pattern", async () => {
      vi.mocked(patternLibraryService.addPattern).mockReturnValue({ id: "pat1" } as any);

      const res = await request(app).post("/patterns").send({ name: "button", category: "component" });
      expect(res.status).toBe(201);
      expect(res.body.id).toBe("pat1");
    });
  });

  describe("GET /patterns/search", () => {
    it("should search patterns", async () => {
      vi.mocked(patternLibraryService.findPatterns).mockReturnValue([{ id: "pat1" }] as any);

      const res = await request(app).get("/patterns/search?q=button");
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
    });
  });

  describe("GET /patterns/category/:category", () => {
    it("should return patterns by category", async () => {
      vi.mocked(patternLibraryService.getByCategory).mockReturnValue([{ id: "pat1" }] as any);

      const res = await request(app).get("/patterns/category/component");
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
    });
  });

  describe("GET /patterns/top", () => {
    it("should return top patterns", async () => {
      vi.mocked(patternLibraryService.getTopPatterns).mockReturnValue([{ id: "pat1" }] as any);

      const res = await request(app).get("/patterns/top?limit=5");
      expect(res.status).toBe(200);
      expect(patternLibraryService.getTopPatterns).toHaveBeenCalledWith(5);
    });
  });

  describe("POST /patterns/suggest", () => {
    it("should suggest patterns for code", async () => {
      vi.mocked(patternLibraryService.suggestPatterns).mockReturnValue([{ id: "pat1" }] as any);

      const res = await request(app).post("/patterns/suggest").send({ code: "function App() {}" });
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
    });

    it("should return 400 without code", async () => {
      const res = await request(app).post("/patterns/suggest").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("POST /patterns/:patternId/usage", () => {
    it("should record pattern usage", async () => {
      const res = await request(app).post("/patterns/pat1/usage").send({ successful: true });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(patternLibraryService.recordUsage).toHaveBeenCalledWith("pat1", true);
    });

    it("should return 400 with invalid body", async () => {
      const res = await request(app).post("/patterns/pat1/usage").send({});
      expect(res.status).toBe(400);
    });
  });
});
