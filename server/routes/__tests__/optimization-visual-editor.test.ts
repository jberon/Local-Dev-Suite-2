import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../services/visual-editor.service", () => ({
  visualEditorService: {
    getInspectorScript: vi.fn(),
    parseSourceCode: vi.fn(),
    getMappings: vi.fn(),
    applyPatch: vi.fn(),
    applyPatches: vi.fn(),
  },
}));
vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));

import { visualEditorService } from "../../services/visual-editor.service";
import visualEditorRouter from "../optimization/visual-editor.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(visualEditorRouter);
  return app;
}

describe("visual-editor routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("GET /inspector-script", () => {
    it("should return inspector script", async () => {
      vi.mocked(visualEditorService.getInspectorScript).mockReturnValue("(function(){})()");

      const res = await request(app).get("/inspector-script");
      expect(res.status).toBe(200);
      expect(res.body.script).toBe("(function(){})()");
    });
  });

  describe("POST /parse", () => {
    it("should parse source code", async () => {
      vi.mocked(visualEditorService.parseSourceCode).mockReturnValue([{ id: "m1" }] as any);

      const res = await request(app).post("/parse").send({
        projectId: "p1",
        files: [{ path: "App.tsx", content: "<div />" }],
      });
      expect(res.status).toBe(200);
      expect(res.body.mappings).toHaveLength(1);
      expect(res.body.count).toBe(1);
    });
  });

  describe("GET /mappings/:projectId", () => {
    it("should return project mappings", async () => {
      vi.mocked(visualEditorService.getMappings).mockReturnValue([{ id: "m1" }, { id: "m2" }] as any);

      const res = await request(app).get("/mappings/p1");
      expect(res.status).toBe(200);
      expect(res.body.mappings).toHaveLength(2);
    });
  });

  describe("POST /apply-patch", () => {
    it("should apply a single patch", async () => {
      vi.mocked(visualEditorService.applyPatch).mockReturnValue({ success: true, code: "updated" } as any);

      const res = await request(app).post("/apply-patch").send({
        projectId: "p1",
        patch: { selector: ".btn", property: "color", value: "red" },
        sourceCode: "const x = 1;",
      });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe("POST /apply-patches", () => {
    it("should apply multiple patches", async () => {
      vi.mocked(visualEditorService.applyPatches).mockReturnValue([
        { success: true },
        { success: true },
      ] as any);

      const res = await request(app).post("/apply-patches").send({
        projectId: "p1",
        patches: [
          { selector: ".btn", property: "color", value: "red" },
          { selector: ".btn", property: "size", value: "lg" },
        ],
        sourceCode: "code",
      });
      expect(res.status).toBe(200);
      expect(res.body.results).toHaveLength(2);
    });
  });
});
