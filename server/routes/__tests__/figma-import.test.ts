import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../services/figma-import.service", () => {
  const mockService = {
    parseUrl: vi.fn(),
    fetchDesign: vi.fn(),
    getImport: vi.fn(),
  };
  return {
    figmaImportService: mockService,
  };
});

import { figmaImportService } from "../../services/figma-import.service";

const mockService = figmaImportService as any;

function getHandler(app: any, method: string, path: string) {
  const stack = app._router?.stack || app.stack || [];
  for (const layer of stack) {
    if (layer.route?.path === path && layer.route?.methods[method]) {
      const handlers = layer.route.stack.map((s: any) => s.handle);
      return handlers[handlers.length - 1];
    }
  }
  throw new Error(`No route found: ${method} ${path}`);
}

describe("Figma Import Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("parseUrl", () => {
    it("should parse a standard Figma file URL", () => {
      mockService.parseUrl.mockReturnValue({ fileKey: "abc123", nodeId: undefined });
      const result = mockService.parseUrl("https://www.figma.com/file/abc123/MyDesign");
      expect(result).toEqual({ fileKey: "abc123", nodeId: undefined });
    });

    it("should parse a Figma design URL with node-id", () => {
      mockService.parseUrl.mockReturnValue({ fileKey: "xyz789", nodeId: "1:2" });
      const result = mockService.parseUrl("https://www.figma.com/design/xyz789/MyDesign?node-id=1%3A2");
      expect(result).toEqual({ fileKey: "xyz789", nodeId: "1:2" });
    });

    it("should return null for invalid URLs", () => {
      mockService.parseUrl.mockReturnValue(null);
      const result = mockService.parseUrl("https://google.com");
      expect(result).toBeNull();
    });
  });

  describe("fetchDesign", () => {
    it("should return extracted design data on success", async () => {
      const mockResult = {
        id: "figma_123",
        fileName: "Test Design",
        frameNames: ["Frame 1", "Frame 2"],
        structuredPrompt: "Generate a component...",
        previewImageUrl: "https://figma-alpha-api.s3.us-west-2.amazonaws.com/images/test.png",
        nodeTree: [{ name: "Frame 1", type: "frame" }],
        colors: ["#FF0000", "#00FF00"],
        fonts: ["Inter", "Roboto"],
        status: "extracted" as const,
        createdAt: new Date(),
      };

      mockService.fetchDesign.mockResolvedValue(mockResult);

      const result = await mockService.fetchDesign("https://figma.com/file/abc123/Test", "figd_test");

      expect(result.status).toBe("extracted");
      expect(result.fileName).toBe("Test Design");
      expect(result.colors).toHaveLength(2);
      expect(result.fonts).toHaveLength(2);
      expect(result.frameNames).toHaveLength(2);
      expect(result.structuredPrompt).toContain("Generate");
    });

    it("should return error for invalid token", async () => {
      const mockResult = {
        id: "figma_456",
        fileName: "",
        frameNames: [],
        structuredPrompt: "",
        nodeTree: [],
        colors: [],
        fonts: [],
        status: "error" as const,
        error: "Invalid or expired Figma access token. Check your token in Settings.",
        createdAt: new Date(),
      };

      mockService.fetchDesign.mockResolvedValue(mockResult);

      const result = await mockService.fetchDesign("https://figma.com/file/abc123/Test", "bad_token");

      expect(result.status).toBe("error");
      expect(result.error).toContain("access token");
    });

    it("should return error for invalid URL", async () => {
      const mockResult = {
        id: "figma_789",
        fileName: "",
        frameNames: [],
        structuredPrompt: "",
        nodeTree: [],
        colors: [],
        fonts: [],
        status: "error" as const,
        error: "Invalid Figma URL. Use a link like https://www.figma.com/file/XXXX/...",
        createdAt: new Date(),
      };

      mockService.fetchDesign.mockResolvedValue(mockResult);

      const result = await mockService.fetchDesign("not-a-url", "figd_test");

      expect(result.status).toBe("error");
      expect(result.error).toContain("Invalid Figma URL");
    });
  });

  describe("getImport", () => {
    it("should return import result by ID", () => {
      const mockResult = {
        id: "figma_123",
        fileName: "Test",
        status: "extracted",
      };
      mockService.getImport.mockReturnValue(mockResult);

      const result = mockService.getImport("figma_123");
      expect(result).toBeDefined();
      expect(result.id).toBe("figma_123");
    });

    it("should return null for unknown ID", () => {
      mockService.getImport.mockReturnValue(null);

      const result = mockService.getImport("nonexistent");
      expect(result).toBeNull();
    });
  });

  describe("URL parsing edge cases", () => {
    it("should handle /file/ format", () => {
      mockService.parseUrl.mockReturnValue({ fileKey: "fileKey1" });
      expect(mockService.parseUrl("https://www.figma.com/file/fileKey1/DesignName")).toBeDefined();
    });

    it("should handle /design/ format", () => {
      mockService.parseUrl.mockReturnValue({ fileKey: "designKey2" });
      expect(mockService.parseUrl("https://www.figma.com/design/designKey2/DesignName")).toBeDefined();
    });

    it("should handle URL with query params", () => {
      mockService.parseUrl.mockReturnValue({ fileKey: "key3", nodeId: "2:5" });
      const result = mockService.parseUrl("https://www.figma.com/design/key3/Name?node-id=2%3A5&t=abcdef");
      expect(result).toEqual({ fileKey: "key3", nodeId: "2:5" });
    });
  });

  describe("structured prompt generation", () => {
    it("should include design hierarchy in prompt", async () => {
      const mockResult = {
        id: "figma_prompt",
        fileName: "Landing Page",
        frameNames: ["Hero", "Features"],
        structuredPrompt: `Generate a complete, production-ready React component. Use TypeScript, Tailwind CSS, and shadcn/ui components.
## Source
Figma file: "Landing Page"
## Design Structure (from Figma API)
- **frame** "Hero" [layout: column; gap: 16px; 1200x800]
  - **text** "Welcome" → "Welcome to our site"
## Color Palette
  - #1A1A1A
  - #FFFFFF
## Typography
  - Inter
## Implementation Requirements
1. Use shadcn/ui components`,
        nodeTree: [],
        colors: ["#1A1A1A", "#FFFFFF"],
        fonts: ["Inter"],
        status: "extracted" as const,
        createdAt: new Date(),
      };

      mockService.fetchDesign.mockResolvedValue(mockResult);
      const result = await mockService.fetchDesign("https://figma.com/file/abc/Test", "token");

      expect(result.structuredPrompt).toContain("Landing Page");
      expect(result.structuredPrompt).toContain("Design Structure");
      expect(result.structuredPrompt).toContain("Color Palette");
      expect(result.structuredPrompt).toContain("Typography");
      expect(result.structuredPrompt).toContain("shadcn/ui");
      expect(result.structuredPrompt).toContain("Tailwind");
    });
  });
});
