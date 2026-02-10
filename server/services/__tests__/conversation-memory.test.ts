import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { ConversationMemoryService } from "../conversation-memory.service";

describe("ConversationMemoryService", () => {
  let service: ConversationMemoryService;

  beforeEach(() => {
    service = ConversationMemoryService.getInstance();
    service.destroy();
  });

  describe("getInstance", () => {
    it("should return a defined instance", () => {
      expect(service).toBeDefined();
    });
  });

  describe("compressHistory", () => {
    it("should compress messages and return CompressedHistory", () => {
      const messages = [
        { role: "user" as const, content: "Create a React component" },
        { role: "assistant" as const, content: "Here is the component code with function App() {}" },
        { role: "user" as const, content: "Add a button" },
        { role: "assistant" as const, content: "Done, added the button component" },
      ];
      const result = service.compressHistory("proj-1", messages);
      expect(result.entries.length).toBeGreaterThan(0);
      expect(result.totalOriginalTokens).toBeGreaterThan(0);
      expect(result.totalCompressedTokens).toBeGreaterThan(0);
      expect(result.compressionRatio).toBeGreaterThan(0);
      expect(result.projectState.projectId).toBe("proj-1");
    });

    it("should filter out system messages", () => {
      const messages = [
        { role: "system" as const, content: "You are a helpful assistant" },
        { role: "user" as const, content: "Hello" },
        { role: "assistant" as const, content: "Hi there!" },
      ];
      const result = service.compressHistory("proj-2", messages);
      const roles = result.entries.map(e => e.role);
      expect(roles).not.toContain("system");
    });

    it("should preserve recent messages", () => {
      const messages = Array.from({ length: 10 }, (_, i) => ({
        role: (i % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
        content: `Message ${i}`,
      }));
      const result = service.compressHistory("proj-3", messages, { preserveRecentCount: 3 });
      expect(result.entries.length).toBeGreaterThanOrEqual(3);
    });

    it("should respect maxEntries config", () => {
      const messages = Array.from({ length: 30 }, (_, i) => ({
        role: (i % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
        content: `Message ${i} with some longer content to test`,
      }));
      const result = service.compressHistory("proj-4", messages, { maxEntries: 5 });
      expect(result.entries.length).toBeLessThanOrEqual(5);
    });

    it("should use existing project state on subsequent calls", () => {
      const messages1 = [{ role: "user" as const, content: "Using React and TypeScript" }];
      service.compressHistory("proj-5", messages1);

      const messages2 = [{ role: "user" as const, content: "Add Express server" }];
      const result = service.compressHistory("proj-5", messages2);
      expect(result.projectState.techStack).toContain("React");
    });
  });

  describe("extractProjectState", () => {
    it("should detect tech stack", () => {
      const messages = [{ role: "user", content: "Build with React and TypeScript using Vite" }];
      const state = service.extractProjectState(messages);
      expect(state.techStack).toContain("React");
      expect(state.techStack).toContain("TypeScript");
      expect(state.techStack).toContain("Vite");
    });

    it("should detect file paths", () => {
      const messages = [{ role: "assistant", content: "Created file /src/components/App.tsx" }];
      const state = service.extractProjectState(messages);
      expect(state.filesCreated.length).toBeGreaterThan(0);
    });

    it("should detect components", () => {
      const messages = [{ role: "assistant", content: "function Header() {}\nconst Footer = () => {}" }];
      const state = service.extractProjectState(messages);
      expect(state.componentsBuilt).toContain("Header");
      expect(state.componentsBuilt).toContain("Footer");
    });

    it("should detect API endpoints", () => {
      const messages = [{ role: "assistant", content: "GET /api/users and POST /api/users/create" }];
      const state = service.extractProjectState(messages);
      expect(state.apiEndpoints.length).toBeGreaterThanOrEqual(2);
    });

    it("should detect project phase - debugging", () => {
      const messages = [{ role: "user", content: "I'm fixing this error and debugging the issue" }];
      const state = service.extractProjectState(messages);
      expect(state.currentPhase).toBe("debugging");
    });

    it("should detect project phase - building", () => {
      const messages = [{ role: "user", content: "I'm building and implementing the feature" }];
      const state = service.extractProjectState(messages);
      expect(state.currentPhase).toBe("building");
    });

    it("should detect project phase - refining", () => {
      const messages = [{ role: "user", content: "Let's do some refactoring and improving" }];
      const state = service.extractProjectState(messages);
      expect(state.currentPhase).toBe("refining");
    });

    it("should detect project phase - planning", () => {
      const messages = [{ role: "user", content: "Let's start planning the project" }];
      const state = service.extractProjectState(messages);
      expect(state.currentPhase).toBe("planning");
    });

    it("should merge with existing state", () => {
      const existing = {
        projectId: "p1",
        filesCreated: ["/src/old.ts"],
        componentsBuilt: ["OldComp"],
        apiEndpoints: [],
        decisionsLog: [],
        currentPhase: "planning" as const,
        techStack: ["React"],
        lastUpdated: Date.now(),
      };
      const messages = [{ role: "user", content: "Now using TypeScript with function NewComp() {}" }];
      const state = service.extractProjectState(messages, existing);
      expect(state.filesCreated).toContain("/src/old.ts");
      expect(state.techStack).toContain("React");
      expect(state.techStack).toContain("TypeScript");
    });
  });

  describe("compressMessage", () => {
    it("should extract file name entities", () => {
      const msg = { role: "assistant" as const, content: "Updated app.tsx and styles.css files" };
      const config = { maxEntries: 20, maxTokensPerEntry: 200, preserveRecentCount: 3, extractEntities: true, trackDecisions: true };
      const entry = service.compressMessage(msg, config);
      expect(entry.keyEntities.length).toBeGreaterThan(0);
    });

    it("should extract actions taken", () => {
      const msg = { role: "assistant" as const, content: "Created Header component and updated styles" };
      const config = { maxEntries: 20, maxTokensPerEntry: 200, preserveRecentCount: 3, extractEntities: true, trackDecisions: true };
      const entry = service.compressMessage(msg, config);
      expect(entry.actionsTaken.length).toBeGreaterThan(0);
    });

    it("should generate a summary", () => {
      const msg = { role: "user" as const, content: "Please create a todo list application with CRUD operations." };
      const config = { maxEntries: 20, maxTokensPerEntry: 200, preserveRecentCount: 3, extractEntities: true, trackDecisions: true };
      const entry = service.compressMessage(msg, config);
      expect(entry.summary.length).toBeGreaterThan(0);
      expect(entry.compressedTokens).toBeGreaterThan(0);
    });

    it("should skip entity extraction when disabled", () => {
      const msg = { role: "assistant" as const, content: "function Test() {} in app.tsx" };
      const config = { maxEntries: 20, maxTokensPerEntry: 200, preserveRecentCount: 3, extractEntities: false, trackDecisions: true };
      const entry = service.compressMessage(msg, config);
      expect(entry.keyEntities).toHaveLength(0);
    });
  });

  describe("buildContextPrompt", () => {
    it("should build a context prompt from compressed history", () => {
      const messages = [
        { role: "user" as const, content: "Build with React and Express" },
        { role: "assistant" as const, content: "Created the project using React and Express" },
      ];
      const compressed = service.compressHistory("proj-ctx", messages);
      const prompt = service.buildContextPrompt(compressed);
      expect(prompt).toContain("[Project Context]");
      expect(prompt).toContain("[Conversation Summary]");
      expect(prompt).toContain("React");
    });
  });

  describe("getProjectState / updateProjectState", () => {
    it("should return undefined for unknown project", () => {
      const state = service.getProjectState("unknown");
      expect(state).toBeUndefined();
    });

    it("should update and retrieve project state", () => {
      service.updateProjectState("p1", { techStack: ["Vue"], currentPhase: "building" });
      const state = service.getProjectState("p1");
      expect(state).toBeDefined();
      expect(state!.techStack).toContain("Vue");
      expect(state!.currentPhase).toBe("building");
    });

    it("should merge updates with existing state", () => {
      service.updateProjectState("p2", { techStack: ["React"] });
      service.updateProjectState("p2", { currentPhase: "debugging" });
      const state = service.getProjectState("p2");
      expect(state!.techStack).toContain("React");
      expect(state!.currentPhase).toBe("debugging");
    });
  });

  describe("getStats", () => {
    it("should track stats after compression", () => {
      const before = service.getStats();
      service.compressHistory("p-stat", [
        { role: "user" as const, content: "Hello" },
        { role: "assistant" as const, content: "Hi!" },
      ]);
      const after = service.getStats();
      expect(after.totalCompressions).toBeGreaterThan(before.totalCompressions);
      expect(after.projectsTracked).toBeGreaterThanOrEqual(1);
    });
  });
});
