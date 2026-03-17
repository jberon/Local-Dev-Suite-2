import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";

vi.mock("../../services/figma-import.service", () => {
  const mockService = {
    parseUrl: vi.fn(),
    fetchDesign: vi.fn(),
    getImport: vi.fn(),
    countNodes: vi.fn(),
  };
  return {
    figmaImportService: mockService,
  };
});

import { figmaImportService } from "../../services/figma-import.service";

const mockService = figmaImportService as unknown as {
  parseUrl: ReturnType<typeof vi.fn>;
  fetchDesign: ReturnType<typeof vi.fn>;
  getImport: ReturnType<typeof vi.fn>;
  countNodes: ReturnType<typeof vi.fn>;
};

async function setupApp() {
  const figmaRoutes = (await import("../optimization/figma-import.routes")).default;
  const app = express();
  app.use(express.json());
  app.use("/figma-import", figmaRoutes);
  return app;
}

function makeRequest(app: express.Express, method: "get" | "post", path: string, body?: Record<string, unknown>) {
  return new Promise<{ status: number; body: Record<string, unknown> }>((resolve) => {
    const req = {
      method: method.toUpperCase(),
      headers: { "content-type": "application/json" } as Record<string, string>,
      body: body ? JSON.stringify(body) : undefined,
    };

    const chunks: Buffer[] = [];
    const res = {
      statusCode: 200,
      headers: {} as Record<string, string>,
      status(code: number) { this.statusCode = code; return this; },
      setHeader(key: string, val: string) { this.headers[key] = val; return this; },
      json(data: Record<string, unknown>) {
        this.setHeader("content-type", "application/json");
        const json = JSON.stringify(data);
        chunks.push(Buffer.from(json));
        resolve({ status: this.statusCode, body: data });
      },
      end() { resolve({ status: this.statusCode, body: {} }); },
    };

    const mockReq = Object.assign(
      require("stream").Readable.from(body ? [JSON.stringify(body)] : [""]),
      {
        method: method.toUpperCase(),
        url: path,
        headers: req.headers,
        body,
        params: {},
        query: {},
      }
    );

    app(mockReq as unknown as express.Request, res as unknown as express.Response, () => {});
  });
}

describe("Figma Import Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("POST /validate-url", () => {
    it("returns valid=true for a proper Figma file URL", async () => {
      mockService.parseUrl.mockReturnValue({ fileKey: "abc123", nodeId: undefined });
      const app = await setupApp();
      const res = await makeRequest(app, "post", "/figma-import/validate-url", {
        url: "https://www.figma.com/file/abc123/MyDesign",
      });
      expect(res.status).toBe(200);
      expect(res.body.valid).toBe(true);
      expect(res.body.fileKey).toBe("abc123");
    });

    it("returns valid=true with nodeId for frame URLs", async () => {
      mockService.parseUrl.mockReturnValue({ fileKey: "xyz", nodeId: "2:5" });
      const app = await setupApp();
      const res = await makeRequest(app, "post", "/figma-import/validate-url", {
        url: "https://www.figma.com/design/xyz/Test?node-id=2%3A5",
      });
      expect(res.status).toBe(200);
      expect(res.body.valid).toBe(true);
      expect(res.body.nodeId).toBe("2:5");
    });

    it("returns valid=false for non-Figma URLs", async () => {
      mockService.parseUrl.mockReturnValue(null);
      const app = await setupApp();
      const res = await makeRequest(app, "post", "/figma-import/validate-url", {
        url: "https://google.com",
      });
      expect(res.status).toBe(200);
      expect(res.body.valid).toBe(false);
    });

    it("returns 400 when URL is missing", async () => {
      const app = await setupApp();
      const res = await makeRequest(app, "post", "/figma-import/validate-url", {});
      expect(res.status).toBe(400);
      expect(res.body.valid).toBe(false);
    });
  });

  describe("POST /fetch", () => {
    const validFetchBody = {
      figmaUrl: "https://www.figma.com/file/abc123/Test",
      accessToken: "figd_test",
    };

    it("returns extracted design data on success", async () => {
      const mockResult = {
        id: "figma_123",
        fileName: "Test Design",
        frameNames: ["Header", "Hero", "Footer"],
        structuredPrompt: "Generate a React component using Tailwind CSS and shadcn/ui...",
        framePrompts: [
          { frameName: "Header", prompt: "Generate Header component..." },
          { frameName: "Hero", prompt: "Generate Hero component..." },
          { frameName: "Footer", prompt: "Generate Footer component..." },
        ],
        previewImageUrl: "https://figma-alpha-api.s3.amazonaws.com/test.png",
        nodeTree: [{ name: "Root", type: "frame", children: [{ name: "Child", type: "text" }] }],
        colors: ["#FF0000", "#00FF00"],
        fonts: ["Inter", "Roboto"],
        status: "extracted" as const,
        createdAt: new Date(),
      };
      mockService.fetchDesign.mockResolvedValue(mockResult);
      mockService.countNodes.mockReturnValue(2);

      const app = await setupApp();
      const res = await makeRequest(app, "post", "/figma-import/fetch", validFetchBody);
      expect(res.status).toBe(200);
      expect(res.body.fileName).toBe("Test Design");
      expect(res.body.nodeCount).toBe(2);
      expect((res.body.framePrompts as Array<unknown>)).toHaveLength(3);
      expect(res.body.structuredPrompt).toContain("Tailwind");
    });

    it("returns 400 for error status from service", async () => {
      mockService.fetchDesign.mockResolvedValue({
        id: "figma_err",
        status: "error",
        error: "Invalid or expired Figma access token. Check your token in Settings.",
        fileName: "",
        frameNames: [],
        structuredPrompt: "",
        framePrompts: [],
        nodeTree: [],
        colors: [],
        fonts: [],
        createdAt: new Date(),
      });

      const app = await setupApp();
      const res = await makeRequest(app, "post", "/figma-import/fetch", validFetchBody);
      expect(res.status).toBe(400);
      expect(res.body.error).toContain("access token");
    });

    it("returns 400 when figmaUrl is missing", async () => {
      const app = await setupApp();
      const res = await makeRequest(app, "post", "/figma-import/fetch", {
        accessToken: "figd_test",
      });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid request");
    });

    it("returns 400 when accessToken is missing", async () => {
      const app = await setupApp();
      const res = await makeRequest(app, "post", "/figma-import/fetch", {
        figmaUrl: "https://www.figma.com/file/abc/Test",
      });
      expect(res.status).toBe(400);
    });
  });

});
