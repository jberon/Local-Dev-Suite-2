import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../lib/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { searchWeb, formatSearchResultsForContext } from "../web-search.service";

describe("searchWeb", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("should return error when apiKey is empty", async () => {
    const result = await searchWeb("test query", "");
    expect(result.success).toBe(false);
    expect(result.results).toEqual([]);
    expect(result.error).toContain("Serper API key not configured");
  });

  it("should return error when apiKey is whitespace", async () => {
    const result = await searchWeb("test query", "   ");
    expect(result.success).toBe(false);
    expect(result.error).toContain("Serper API key not configured");
  });

  it("should return results on successful response", async () => {
    const mockResponse = {
      ok: true,
      json: vi.fn().mockResolvedValue({
        organic: [
          { title: "Result 1", snippet: "Snippet 1", link: "https://example.com/1" },
          { title: "Result 2", snippet: "Snippet 2", link: "https://example.com/2" },
        ],
      }),
    };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockResponse as any);

    const result = await searchWeb("test query", "valid-key");
    expect(result.success).toBe(true);
    expect(result.results).toHaveLength(2);
    expect(result.results[0].title).toBe("Result 1");
    expect(result.results[0].url).toBe("https://example.com/1");
  });

  it("should limit to 5 results", async () => {
    const organic = Array.from({ length: 10 }, (_, i) => ({
      title: `Result ${i}`,
      snippet: `Snippet ${i}`,
      link: `https://example.com/${i}`,
    }));
    const mockResponse = {
      ok: true,
      json: vi.fn().mockResolvedValue({ organic }),
    };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockResponse as any);

    const result = await searchWeb("test", "key");
    expect(result.results).toHaveLength(5);
  });

  it("should handle non-ok response", async () => {
    const mockResponse = {
      ok: false,
      status: 401,
      text: vi.fn().mockResolvedValue("Unauthorized"),
    };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockResponse as any);

    const result = await searchWeb("test", "bad-key");
    expect(result.success).toBe(false);
    expect(result.error).toContain("401");
  });

  it("should handle network errors", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Network failure"));

    const result = await searchWeb("test", "key");
    expect(result.success).toBe(false);
    expect(result.error).toContain("Network error");
    expect(result.error).toContain("Network failure");
  });

  it("should handle missing organic data", async () => {
    const mockResponse = {
      ok: true,
      json: vi.fn().mockResolvedValue({}),
    };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockResponse as any);

    const result = await searchWeb("test", "key");
    expect(result.success).toBe(true);
    expect(result.results).toEqual([]);
  });

  it("should handle missing fields in organic results", async () => {
    const mockResponse = {
      ok: true,
      json: vi.fn().mockResolvedValue({
        organic: [{ title: null, snippet: undefined }],
      }),
    };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockResponse as any);

    const result = await searchWeb("test", "key");
    expect(result.success).toBe(true);
    expect(result.results[0].title).toBe("");
    expect(result.results[0].snippet).toBe("");
    expect(result.results[0].url).toBe("");
  });
});

describe("formatSearchResultsForContext", () => {
  it("should return empty string for empty results", () => {
    expect(formatSearchResultsForContext([])).toBe("");
  });

  it("should format results with numbers and URLs", () => {
    const results = [
      { title: "Title 1", snippet: "Snippet 1", url: "https://example.com/1" },
      { title: "Title 2", snippet: "Snippet 2", url: "https://example.com/2" },
    ];
    const context = formatSearchResultsForContext(results);
    expect(context).toContain("1. Title 1");
    expect(context).toContain("Snippet 1");
    expect(context).toContain("https://example.com/1");
    expect(context).toContain("2. Title 2");
    expect(context).toContain("Cite key URLs");
  });
});
