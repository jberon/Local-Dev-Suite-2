import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../services/security-scanning.service", () => ({
  securityScanningService: {
    scanFiles: vi.fn(),
    scanSingleFile: vi.fn(),
  },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));

import { securityScanningService } from "../../services/security-scanning.service";
import { registerSecurityRoutes } from "../optimization/security.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  registerSecurityRoutes(router);
  app.use(router);
  return app;
}

describe("security routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("POST /security/scan", () => {
    it("should scan files for security issues", async () => {
      vi.mocked(securityScanningService.scanFiles).mockResolvedValue({ issues: [], score: 100 } as any);

      const res = await request(app).post("/security/scan").send({
        files: [{ path: "index.ts", content: "const x = 1;" }],
      });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("issues");
      expect(res.body).toHaveProperty("score");
    });

    it("should return 400 without files array", async () => {
      const res = await request(app).post("/security/scan").send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toBe("files array is required");
    });

    it("should return 400 when files is not an array", async () => {
      const res = await request(app).post("/security/scan").send({ files: "not-an-array" });
      expect(res.status).toBe(400);
    });
  });

  describe("POST /security/scan-file", () => {
    it("should scan a single file", async () => {
      vi.mocked(securityScanningService.scanSingleFile).mockReturnValue([{ type: "warning" }] as any);

      const res = await request(app).post("/security/scan-file").send({
        content: "eval(userInput)",
        filePath: "src/index.ts",
      });
      expect(res.status).toBe(200);
      expect(res.body.issues).toHaveLength(1);
    });

    it("should return 400 without content", async () => {
      const res = await request(app).post("/security/scan-file").send({ filePath: "a.ts" });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe("content and filePath are required");
    });

    it("should return 400 without filePath", async () => {
      const res = await request(app).post("/security/scan-file").send({ content: "code" });
      expect(res.status).toBe(400);
    });
  });
});
