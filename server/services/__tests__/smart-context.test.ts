import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock("../context-pruning.service", () => ({
  contextPruningService: { prune: vi.fn() },
}));

import { smartContextService } from "../smart-context.service";

describe("SmartContextService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    smartContextService.destroy();
  });

  it("extractSemanticChunks should return decision chunks from messages", () => {
    const messages = [
      { role: "user" as const, content: "I decided to use React for the frontend. Going with TypeScript for type safety.", timestamp: Date.now() },
    ];

    const chunks = smartContextService.extractSemanticChunks(messages);
    expect(chunks.length).toBeGreaterThan(0);
    const decisionChunks = chunks.filter(c => c.type === "decision");
    expect(decisionChunks.length).toBeGreaterThan(0);
    expect(decisionChunks[0].importance).toBe(0.9);
  });

  it("extractSemanticChunks should extract error chunks", () => {
    const messages = [
      { role: "user" as const, content: "I got this error: TypeError: Cannot read properties of undefined", timestamp: Date.now() },
    ];

    const chunks = smartContextService.extractSemanticChunks(messages);
    const errorChunks = chunks.filter(c => c.type === "error");
    expect(errorChunks.length).toBeGreaterThan(0);
  });

  it("updateProjectMemory should create and return memory for a project", () => {
    const messages = [
      { role: "user" as const, content: "I decided to use React with TypeScript for this project.", timestamp: Date.now() },
      { role: "assistant" as const, content: "I'll use React with TypeScript as you prefer.", timestamp: Date.now() },
    ];

    const memory = smartContextService.updateProjectMemory("test-project", messages);
    expect(memory.projectId).toBe("test-project");
    expect(memory.lastUpdated).toBeInstanceOf(Date);
  });

  it("getProjectMemory should return null for unknown project", () => {
    const memory = smartContextService.getProjectMemory("unknown-project");
    expect(memory).toBeNull();
  });

  it("buildOptimizedContext should allocate token budgets correctly", () => {
    const files = [
      { path: "src/App.tsx", content: "export default function App() { return <div>Hello</div>; }" },
      { path: "src/utils.ts", content: "export function add(a: number, b: number) { return a + b; }" },
    ];
    const chatHistory = [
      { role: "user" as const, content: "Build a calculator app", timestamp: Date.now() },
    ];

    const result = smartContextService.buildOptimizedContext(
      "test-project",
      "add a multiply feature",
      files,
      chatHistory,
      { contextWindow: 4096 }
    );

    expect(result.selectedFiles).toBeDefined();
    expect(result.tokenUsage).toBeDefined();
    expect(result.tokenUsage.total).toBeGreaterThanOrEqual(0);
    expect(result.tokenUsage.files).toBeGreaterThanOrEqual(0);
  });
});
