import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../lib/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

const mockCreate = vi.fn();
vi.mock("openai", () => {
  return {
    default: class {
      chat = {
        completions: {
          create: mockCreate,
        },
      };
    },
  };
});

import { shouldUseWebSearch, decideWebSearchAction } from "../web-search-classifier.service";

describe("shouldUseWebSearch", () => {
  const settings = {
    endpoint: "http://localhost:1234/v1",
    model: "test-model",
  } as any;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return needsWeb=true when LLM responds USE_WEB", async () => {
    mockCreate.mockResolvedValue({
      choices: [{ message: { content: "USE_WEB" } }],
    });
    const result = await shouldUseWebSearch("What is the weather today?", settings);
    expect(result.needsWeb).toBe(true);
    expect(result.reason).toContain("up-to-date");
  });

  it("should return needsWeb=false when LLM responds NO_WEB", async () => {
    mockCreate.mockResolvedValue({
      choices: [{ message: { content: "NO_WEB" } }],
    });
    const result = await shouldUseWebSearch("What is 2+2?", settings);
    expect(result.needsWeb).toBe(false);
    expect(result.reason).toContain("general knowledge");
  });

  it("should return needsWeb=false on error", async () => {
    mockCreate.mockRejectedValue(new Error("Connection refused"));
    const result = await shouldUseWebSearch("test", settings);
    expect(result.needsWeb).toBe(false);
    expect(result.reason).toContain("Classification failed");
  });

  it("should handle empty response", async () => {
    mockCreate.mockResolvedValue({
      choices: [{ message: { content: "" } }],
    });
    const result = await shouldUseWebSearch("test", settings);
    expect(result.needsWeb).toBe(false);
  });

  it("should handle null choices", async () => {
    mockCreate.mockResolvedValue({ choices: [] });
    const result = await shouldUseWebSearch("test", settings);
    expect(result.needsWeb).toBe(false);
  });

  it("should handle mixed case response containing USE_WEB", async () => {
    mockCreate.mockResolvedValue({
      choices: [{ message: { content: "I think USE_WEB is needed" } }],
    });
    const result = await shouldUseWebSearch("test", settings);
    expect(result.needsWeb).toBe(true);
  });
});

describe("decideWebSearchAction", () => {
  it("should return skip when needsWeb is false", () => {
    const result = decideWebSearchAction(false, true, true);
    expect(result.action).toBe("skip");
  });

  it("should return search when needsWeb=true, enabled=true, hasKey=true", () => {
    const result = decideWebSearchAction(true, true, true);
    expect(result.action).toBe("search");
  });

  it("should return ask_permission when needsWeb=true, enabled=true, hasKey=false", () => {
    const result = decideWebSearchAction(true, true, false);
    expect(result.action).toBe("ask_permission");
    expect(result.reason).toContain("API key is missing");
  });

  it("should return ask_permission when needsWeb=true, enabled=false", () => {
    const result = decideWebSearchAction(true, false, true);
    expect(result.action).toBe("ask_permission");
    expect(result.reason).toContain("disabled");
  });

  it("should return ask_permission when needsWeb=true, enabled=false, hasKey=false", () => {
    const result = decideWebSearchAction(true, false, false);
    expect(result.action).toBe("ask_permission");
  });
});
