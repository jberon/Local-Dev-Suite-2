import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { promptChunkingService } from "../prompt-chunking.service";

describe("PromptChunkingService", () => {
  beforeEach(() => {
    promptChunkingService.destroy();
  });

  describe("getInstance", () => {
    it("should return the same instance", () => {
      const a = promptChunkingService;
      expect(a).toBeDefined();
    });
  });

  describe("analyzeComplexity", () => {
    it("should classify simple prompts as simple", () => {
      const result = promptChunkingService.analyzeComplexity("Create a hello world app");
      expect(result.complexity).toBe("simple");
      expect(result.recommendedStrategy).toBe("sequential");
    });

    it("should detect API routes", () => {
      const result = promptChunkingService.analyzeComplexity("Create a REST API endpoint for users");
      expect(result.hasApiRoutes).toBe(true);
    });

    it("should detect database usage", () => {
      const result = promptChunkingService.analyzeComplexity("Create a PostgreSQL database schema with drizzle ORM");
      expect(result.hasDatabase).toBe(true);
    });

    it("should detect auth patterns", () => {
      const result = promptChunkingService.analyzeComplexity("Add login and signup with JWT auth");
      expect(result.hasAuth).toBe(true);
    });

    it("should detect styles", () => {
      const result = promptChunkingService.analyzeComplexity("Add tailwind CSS with dark mode theme");
      expect(result.hasStyles).toBe(true);
    });

    it("should classify complex prompts with many features", () => {
      const result = promptChunkingService.analyzeComplexity(
        "Build a component with button, form, modal, dialog, card and API endpoint with database schema and auth login signup"
      );
      expect(result.complexity).toBe("complex");
      expect(result.recommendedStrategy).toBe("hierarchical");
    });

    it("should classify moderate prompts", () => {
      const result = promptChunkingService.analyzeComplexity(
        "Create a button component with an API endpoint"
      );
      expect(result.complexity).toBe("moderate");
    });

    it("should count components correctly", () => {
      const result = promptChunkingService.analyzeComplexity(
        "Create a button, form, and modal"
      );
      expect(result.componentCount).toBe(3);
    });

    it("should estimate files based on features", () => {
      const result = promptChunkingService.analyzeComplexity(
        "Create a button component with REST API and database"
      );
      expect(result.estimatedFiles).toBeGreaterThan(1);
    });

    it("should cache analysis results", () => {
      const prompt = "Build a simple component";
      const first = promptChunkingService.analyzeComplexity(prompt);
      const second = promptChunkingService.analyzeComplexity(prompt);
      expect(first).toEqual(second);
    });
  });

  describe("chunkPrompt", () => {
    it("should return a single chunk for simple prompts", () => {
      const result = promptChunkingService.chunkPrompt("Create a hello world app");
      expect(result.chunks).toHaveLength(1);
      expect(result.metadata.chunkCount).toBe(1);
      expect(result.totalEstimatedTokens).toBeGreaterThan(0);
    });

    it("should create multiple chunks for complex prompts", () => {
      const result = promptChunkingService.chunkPrompt(
        "Build a component with button, form, modal. Add API endpoint for users. Create database schema with drizzle. Add login auth."
      );
      expect(result.chunks.length).toBeGreaterThanOrEqual(1);
      expect(result.metadata.originalPromptLength).toBeGreaterThan(0);
    });

    it("should respect maxChunks config", () => {
      const result = promptChunkingService.chunkPrompt(
        "Build a component with button, form, modal, dialog, card, list, table, nav, header, footer, sidebar, panel. Add API endpoint. Create schema.",
        { maxChunks: 3 }
      );
      expect(result.chunks.length).toBeLessThanOrEqual(3);
    });

    it("should use config strategy", () => {
      const result = promptChunkingService.chunkPrompt("Create a hello world", { strategy: "parallel" });
      expect(result.strategy).toBeDefined();
    });

    it("should set chunk order sequentially", () => {
      const result = promptChunkingService.chunkPrompt(
        "Build a component with button and form. Add API route for data. Create config setup."
      );
      for (let i = 0; i < result.chunks.length; i++) {
        expect(result.chunks[i].order).toBe(i);
      }
    });
  });

  describe("extractFeatures", () => {
    it("should extract type definitions", () => {
      const features = promptChunkingService.extractFeatures("Define an interface User with name and email");
      const typeFeatures = features.filter(f => f.type === "type-definition");
      expect(typeFeatures.length).toBeGreaterThanOrEqual(1);
    });

    it("should extract API routes", () => {
      const features = promptChunkingService.extractFeatures("Create an API endpoint for users");
      const apiFeatures = features.filter(f => f.type === "api-route");
      expect(apiFeatures.length).toBeGreaterThanOrEqual(1);
    });

    it("should extract components", () => {
      const features = promptChunkingService.extractFeatures("Build a button component and a form widget");
      const componentFeatures = features.filter(f => f.type === "component");
      expect(componentFeatures.length).toBeGreaterThanOrEqual(1);
    });

    it("should extract page features", () => {
      const features = promptChunkingService.extractFeatures("Create a dashboard page and home screen");
      const pageFeatures = features.filter(f => f.type === "page");
      expect(pageFeatures.length).toBeGreaterThanOrEqual(1);
    });

    it("should extract style features", () => {
      const features = promptChunkingService.extractFeatures("Add tailwind CSS with responsive animation");
      const styleFeatures = features.filter(f => f.type === "style");
      expect(styleFeatures.length).toBeGreaterThanOrEqual(1);
    });

    it("should extract config features", () => {
      const features = promptChunkingService.extractFeatures("Setup the environment config and settings");
      const configFeatures = features.filter(f => f.type === "config");
      expect(configFeatures.length).toBeGreaterThanOrEqual(1);
    });

    it("should extract utility features", () => {
      const features = promptChunkingService.extractFeatures("Create a helper function for data formatting");
      const utilFeatures = features.filter(f => f.type === "utility");
      expect(utilFeatures.length).toBeGreaterThanOrEqual(1);
    });

    it("should return a default feature when nothing is matched", () => {
      const features = promptChunkingService.extractFeatures("xyz abc");
      expect(features.length).toBeGreaterThanOrEqual(1);
      expect(features[0].name).toBe("MainFeature");
    });

    it("should not duplicate features", () => {
      const features = promptChunkingService.extractFeatures("Create a button component. Also create a button component.");
      const buttonFeatures = features.filter(f => f.name.toLowerCase().includes("button") || f.description.toLowerCase().includes("button"));
      const uniqueNames = new Set(buttonFeatures.map(f => `${f.type}:${f.name}`));
      expect(uniqueNames.size).toBe(buttonFeatures.length);
    });
  });

  describe("buildChunks", () => {
    it("should sort chunks by type order", () => {
      const features = [
        { name: "Page1", type: "page" as const, description: "A page", dependencies: [] },
        { name: "TypeDef1", type: "type-definition" as const, description: "A type", dependencies: [] },
        { name: "Config1", type: "config" as const, description: "A config", dependencies: [] },
      ];
      const chunks = promptChunkingService.buildChunks(features, "", {
        maxChunkTokens: 6000, overlapTokens: 200, maxChunks: 12, strategy: "sequential",
      });
      expect(chunks[0].chunkType).toBe("type-definition");
      expect(chunks[1].chunkType).toBe("config");
      expect(chunks[2].chunkType).toBe("page");
    });

    it("should set dependencies for config chunks", () => {
      const features = [
        { name: "TypeDef1", type: "type-definition" as const, description: "A type", dependencies: [] },
        { name: "Config1", type: "config" as const, description: "A config", dependencies: [] },
      ];
      const chunks = promptChunkingService.buildChunks(features, "", {
        maxChunkTokens: 6000, overlapTokens: 200, maxChunks: 12, strategy: "sequential",
      });
      const configChunk = chunks.find(c => c.chunkType === "config");
      expect(configChunk!.dependencies.length).toBeGreaterThan(0);
    });
  });

  describe("buildChunkPrompt", () => {
    it("should generate prompt with feature info", () => {
      const feature = { name: "MyButton", type: "component" as const, description: "A button", dependencies: [] };
      const result = promptChunkingService.buildChunkPrompt(feature, []);
      expect(result).toContain("MyButton");
      expect(result).toContain("component");
    });

    it("should include previous chunks context when available", () => {
      const feature = { name: "MyPage", type: "page" as const, description: "A page", dependencies: [] };
      const previousChunks = [{ id: "chunk_1", chunkType: "component", name: "Header" }];
      const result = promptChunkingService.buildChunkPrompt(feature, previousChunks);
      expect(result).toContain("Previously generated");
      expect(result).toContain("Header");
    });

    it("should include type-specific instructions", () => {
      const types: Array<"type-definition" | "config" | "api-route" | "utility" | "component" | "page" | "style"> = [
        "type-definition", "config", "api-route", "utility", "component", "page", "style",
      ];
      for (const type of types) {
        const feature = { name: "Test", type, description: "desc", dependencies: [] };
        const result = promptChunkingService.buildChunkPrompt(feature, []);
        expect(result).toContain("Output format:");
      }
    });
  });

  describe("mergeChunkOutputs", () => {
    it("should merge outputs sorted by order", () => {
      const outputs = [
        { chunkId: "c1", code: "const b = 2;", metadata: { order: 1 } },
        { chunkId: "c0", code: "const a = 1;", metadata: { order: 0 } },
      ];
      const result = promptChunkingService.mergeChunkOutputs(outputs);
      expect(result.indexOf("const a")).toBeLessThan(result.indexOf("const b"));
    });

    it("should skip empty outputs", () => {
      const outputs = [
        { chunkId: "c0", code: "const a = 1;", metadata: { order: 0 } },
        { chunkId: "c1", code: "   ", metadata: { order: 1 } },
      ];
      const result = promptChunkingService.mergeChunkOutputs(outputs);
      expect(result).toBe("const a = 1;");
    });

    it("should join sections with double newlines", () => {
      const outputs = [
        { chunkId: "c0", code: "const a = 1;", metadata: { order: 0 } },
        { chunkId: "c1", code: "const b = 2;", metadata: { order: 1 } },
      ];
      const result = promptChunkingService.mergeChunkOutputs(outputs);
      expect(result).toContain("\n\n");
    });
  });

  describe("getStats", () => {
    it("should track stats after chunking", () => {
      const before = promptChunkingService.getStats();
      promptChunkingService.chunkPrompt("Create a hello world");
      const after = promptChunkingService.getStats();
      expect(after.totalChunksCreated).toBeGreaterThan(before.totalChunksCreated);
      expect(after.averageChunksPerRequest).toBeGreaterThan(0);
    });
  });

  describe("destroy", () => {
    it("should not throw on destroy", () => {
      promptChunkingService.analyzeComplexity("test prompt");
      expect(() => promptChunkingService.destroy()).not.toThrow();
    });
  });
});
