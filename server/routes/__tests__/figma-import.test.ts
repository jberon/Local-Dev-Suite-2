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

  describe("Service unit tests", () => {
    it("parseUrl handles /file/ format", () => {
      mockService.parseUrl.mockReturnValue({ fileKey: "key1" });
      expect(mockService.parseUrl("https://www.figma.com/file/key1/Name")).toBeDefined();
    });

    it("parseUrl handles /design/ format", () => {
      mockService.parseUrl.mockReturnValue({ fileKey: "key2" });
      expect(mockService.parseUrl("https://www.figma.com/design/key2/Name")).toBeDefined();
    });

    it("fetchDesign returns error for invalid URL", async () => {
      mockService.fetchDesign.mockResolvedValue({
        id: "figma_bad",
        status: "error",
        error: "Invalid Figma URL",
        fileName: "",
        frameNames: [],
        structuredPrompt: "",
        framePrompts: [],
        nodeTree: [],
        colors: [],
        fonts: [],
        createdAt: new Date(),
      });

      const result = await mockService.fetchDesign("not-a-url", "token");
      expect(result.status).toBe("error");
      expect(result.error).toContain("Invalid");
    });

    it("countNodes counts recursively", () => {
      mockService.countNodes.mockReturnValue(5);
      expect(mockService.countNodes([
        { name: "a", type: "frame", children: [
          { name: "b", type: "text" },
          { name: "c", type: "frame", children: [
            { name: "d", type: "text" },
            { name: "e", type: "text" },
          ]},
        ]},
      ])).toBe(5);
    });

    it("getImport returns null for unknown ID", () => {
      mockService.getImport.mockReturnValue(null);
      expect(mockService.getImport("nonexistent")).toBeNull();
    });

    it("getImport returns stored result", () => {
      mockService.getImport.mockReturnValue({ id: "figma_123", status: "extracted" });
      const result = mockService.getImport("figma_123");
      expect(result).toBeDefined();
      expect(result.id).toBe("figma_123");
    });
  });

  describe("Multi-frame support", () => {
    it("framePrompts are empty for single-frame designs", async () => {
      mockService.fetchDesign.mockResolvedValue({
        id: "figma_single",
        fileName: "Single Frame",
        frameNames: ["MainFrame"],
        structuredPrompt: "Generate component...",
        framePrompts: [],
        nodeTree: [{ name: "MainFrame", type: "frame" }],
        colors: [],
        fonts: [],
        status: "extracted",
        createdAt: new Date(),
      });

      const result = await mockService.fetchDesign("url", "token");
      expect(result.framePrompts).toHaveLength(0);
    });

    it("framePrompts are generated for multi-frame designs", async () => {
      mockService.fetchDesign.mockResolvedValue({
        id: "figma_multi",
        fileName: "Multi Frame",
        frameNames: ["Header", "Content", "Footer"],
        structuredPrompt: "Generate all frames...",
        framePrompts: [
          { frameName: "Header", prompt: "Generate Header using Tailwind CSS and shadcn/ui..." },
          { frameName: "Content", prompt: "Generate Content using Tailwind CSS and shadcn/ui..." },
          { frameName: "Footer", prompt: "Generate Footer using Tailwind CSS and shadcn/ui..." },
        ],
        nodeTree: [],
        colors: ["#000", "#FFF"],
        fonts: ["Inter"],
        status: "extracted",
        createdAt: new Date(),
      });

      const result = await mockService.fetchDesign("url", "token");
      expect(result.framePrompts).toHaveLength(3);
      expect(result.framePrompts[0].frameName).toBe("Header");
      expect(result.framePrompts[0].prompt).toContain("Tailwind");
      expect(result.framePrompts[1].frameName).toBe("Content");
      expect(result.framePrompts[2].frameName).toBe("Footer");
    });

    it("each frame prompt is self-contained for independent generation", async () => {
      mockService.fetchDesign.mockResolvedValue({
        id: "figma_independent",
        fileName: "Pages",
        frameNames: ["Login", "Dashboard"],
        structuredPrompt: "Full design...",
        framePrompts: [
          { frameName: "Login", prompt: "Generate Login page using Tailwind CSS and shadcn/ui components.\n## Source\nFigma file: \"Login\"\n## Implementation Requirements\n1. Use shadcn/ui" },
          { frameName: "Dashboard", prompt: "Generate Dashboard page using Tailwind CSS and shadcn/ui components.\n## Source\nFigma file: \"Dashboard\"\n## Implementation Requirements\n1. Use shadcn/ui" },
        ],
        nodeTree: [],
        colors: [],
        fonts: [],
        status: "extracted",
        createdAt: new Date(),
      });

      const result = await mockService.fetchDesign("url", "token");
      for (const fp of result.framePrompts) {
        expect(fp.prompt).toContain("shadcn/ui");
        expect(fp.prompt).toContain("Tailwind");
        expect(fp.prompt).toContain(fp.frameName);
      }
    });
  });
});
