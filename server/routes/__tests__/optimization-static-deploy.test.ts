import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));

import staticDeployRouter from "../optimization/static-deploy.routes";

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(staticDeployRouter);
  return app;
}

describe("static-deploy routes", () => {
  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    app = createApp();
  });

  describe("POST /build", () => {
    it("should generate a static deploy bundle from code", async () => {
      const res = await request(app).post("/build").send({
        projectId: "p1",
        code: "<html><body>Hello</body></html>",
      });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("html");
      expect(res.body).toHaveProperty("size");
      expect(res.body.html).toContain("Hello");
    });

    it("should generate bundle from files array", async () => {
      const res = await request(app).post("/build").send({
        projectId: "p1",
        code: "",
        files: [
          { path: "App.tsx", content: "export default function App() { return <div>App</div>; }" },
          { path: "styles.css", content: "body { margin: 0; }" },
        ],
      });
      expect(res.status).toBe(200);
      expect(res.body.html).toContain("App");
      expect(res.body.html).toContain("body { margin: 0; }");
      expect(res.body.html).toContain("<!DOCTYPE html>");
    });

    it("should return fallback HTML when no code or files", async () => {
      const res = await request(app).post("/build").send({ projectId: "p1" });
      expect(res.status).toBe(200);
      expect(res.body.html).toContain("No content to deploy");
    });
  });
});
