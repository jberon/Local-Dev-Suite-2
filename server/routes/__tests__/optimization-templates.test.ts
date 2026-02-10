import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../services/auth-db-templates.service", () => ({
  authDbTemplatesService: {
    getAuthTemplates: vi.fn(),
    getAuthTemplate: vi.fn(),
    getDatabaseTemplates: vi.fn(),
    getDatabaseTemplate: vi.fn(),
    detectAuthIntent: vi.fn(),
    detectDatabaseIntent: vi.fn(),
    generateAuthCode: vi.fn(),
    generateDatabaseCode: vi.fn(),
  },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));

import { authDbTemplatesService } from "../../services/auth-db-templates.service";
import templatesRouter from "../optimization/templates.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(templatesRouter);
  return app;
}

describe("templates routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("GET /auth", () => {
    it("should return all auth templates", async () => {
      const mockTemplates = [{ type: "email-password" }];
      vi.mocked(authDbTemplatesService.getAuthTemplates).mockReturnValue(mockTemplates as any);

      const res = await request(app).get("/auth");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockTemplates);
    });
  });

  describe("GET /auth/:type", () => {
    it("should return a specific auth template", async () => {
      vi.mocked(authDbTemplatesService.getAuthTemplate).mockReturnValue({ type: "jwt-token" } as any);

      const res = await request(app).get("/auth/jwt-token");
      expect(res.status).toBe(200);
      expect(res.body.type).toBe("jwt-token");
    });

    it("should return 404 when template not found", async () => {
      vi.mocked(authDbTemplatesService.getAuthTemplate).mockReturnValue(null as any);

      const res = await request(app).get("/auth/unknown");
      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Auth template not found");
    });
  });

  describe("GET /database", () => {
    it("should return all database templates", async () => {
      const mockTemplates = [{ type: "postgres" }];
      vi.mocked(authDbTemplatesService.getDatabaseTemplates).mockReturnValue(mockTemplates as any);

      const res = await request(app).get("/database");
      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockTemplates);
    });
  });

  describe("GET /database/:type", () => {
    it("should return a specific database template", async () => {
      vi.mocked(authDbTemplatesService.getDatabaseTemplate).mockReturnValue({ type: "postgres" } as any);

      const res = await request(app).get("/database/postgres");
      expect(res.status).toBe(200);
      expect(res.body.type).toBe("postgres");
    });

    it("should return 404 when template not found", async () => {
      vi.mocked(authDbTemplatesService.getDatabaseTemplate).mockReturnValue(null as any);

      const res = await request(app).get("/database/unknown");
      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Database template not found");
    });
  });

  describe("POST /detect-intent", () => {
    it("should detect auth and database intents", async () => {
      vi.mocked(authDbTemplatesService.detectAuthIntent).mockReturnValue(true);
      vi.mocked(authDbTemplatesService.detectDatabaseIntent).mockReturnValue(false);

      const res = await request(app).post("/detect-intent").send({ prompt: "add login page" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ hasAuth: true, hasDatabase: false });
    });
  });

  describe("POST /auth/:type/generate", () => {
    it("should generate auth code", async () => {
      vi.mocked(authDbTemplatesService.generateAuthCode).mockReturnValue([{ path: "auth.ts", content: "code" }] as any);

      const res = await request(app).post("/auth/jwt-token/generate");
      expect(res.status).toBe(200);
      expect(res.body.files).toHaveLength(1);
    });
  });

  describe("POST /database/:type/generate", () => {
    it("should generate database code", async () => {
      vi.mocked(authDbTemplatesService.generateDatabaseCode).mockReturnValue([{ path: "db.ts", content: "code" }] as any);

      const res = await request(app).post("/database/postgres/generate").send({ schemaDescription: "users table" });
      expect(res.status).toBe(200);
      expect(res.body.files).toHaveLength(1);
    });
  });
});
