import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./queryClient", () => ({
  apiRequest: vi.fn(),
}));

import { trackEvent, submitFeedback, getAnalyticsOverview, getInsights, generateInsights, getSuccessfulPrompts } from "./analytics";
import { apiRequest } from "./queryClient";

const mockApiRequest = vi.mocked(apiRequest);

describe("trackEvent", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockApiRequest.mockResolvedValue(new Response("{}", { status: 200 }));
  });

  it("calls apiRequest with correct params", async () => {
    await trackEvent("generation_started", "proj-1", { length: 100 });
    expect(mockApiRequest).toHaveBeenCalledWith("POST", "/api/analytics/events", {
      type: "generation_started",
      projectId: "proj-1",
      data: { length: 100 },
    });
  });

  it("does not throw on error", async () => {
    mockApiRequest.mockRejectedValue(new Error("fail"));
    await expect(trackEvent("generation_started")).resolves.toBeUndefined();
  });
});

describe("submitFeedback", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("sends feedback and returns response", async () => {
    const feedback = { projectId: "p1", rating: "positive" as const, prompt: "test" };
    const responseData = { id: "f1", ...feedback };
    mockApiRequest.mockResolvedValue(new Response(JSON.stringify(responseData), { status: 200 }));

    const result = await submitFeedback(feedback);
    expect(result).toEqual(responseData);
  });

  it("returns null on error", async () => {
    mockApiRequest.mockRejectedValue(new Error("fail"));
    const result = await submitFeedback({ projectId: "p1", rating: "negative", prompt: "test" });
    expect(result).toBeNull();
  });
});

describe("getAnalyticsOverview", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("fetches overview data", async () => {
    const data = { totalProjects: 5 };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(data)));
    const result = await getAnalyticsOverview();
    expect(result).toEqual(data);
  });

  it("returns null on error", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("fail"));
    const result = await getAnalyticsOverview();
    expect(result).toBeNull();
  });
});

describe("getInsights", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("fetches insights", async () => {
    const data = [{ id: "i1", text: "test" }];
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(data)));
    const result = await getInsights();
    expect(result).toEqual(data);
  });

  it("returns empty array on error", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("fail"));
    const result = await getInsights();
    expect(result).toEqual([]);
  });
});

describe("generateInsights", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("posts settings and returns insights", async () => {
    const responseData = { generated: 3, insights: [{ id: "i1" }] };
    mockApiRequest.mockResolvedValue(new Response(JSON.stringify(responseData)));

    const result = await generateInsights({ endpoint: "http://localhost", model: "gpt-4", temperature: 0.7 });
    expect(result).toEqual(responseData);
  });

  it("returns default on error", async () => {
    mockApiRequest.mockRejectedValue(new Error("fail"));
    const result = await generateInsights({ endpoint: "", model: "", temperature: 0 });
    expect(result).toEqual({ generated: 0, insights: [] });
  });
});

describe("getSuccessfulPrompts", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("fetches prompts with limit", async () => {
    const data = [{ prompt: "test", timestamp: 123 }];
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(data)));
    const result = await getSuccessfulPrompts(5);
    expect(fetch).toHaveBeenCalledWith("/api/analytics/successful-prompts?limit=5");
    expect(result).toEqual(data);
  });

  it("uses default limit of 10", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("[]"));
    await getSuccessfulPrompts();
    expect(fetch).toHaveBeenCalledWith("/api/analytics/successful-prompts?limit=10");
  });

  it("returns empty array on error", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("fail"));
    const result = await getSuccessfulPrompts();
    expect(result).toEqual([]);
  });
});
