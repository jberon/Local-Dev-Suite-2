import { describe, it, expect, vi, beforeEach } from "vitest";
import { apiRequest, getQueryFn, queryClient } from "./queryClient";

describe("apiRequest", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("makes GET request without body", async () => {
    const mockResponse = new Response(JSON.stringify({ ok: true }), { status: 200 });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockResponse);

    const res = await apiRequest("GET", "/api/test");
    expect(fetch).toHaveBeenCalledWith("/api/test", {
      method: "GET",
      headers: {},
      body: undefined,
      credentials: "include",
    });
    expect(res.ok).toBe(true);
  });

  it("makes POST request with JSON body", async () => {
    const mockResponse = new Response("{}", { status: 200 });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockResponse);

    await apiRequest("POST", "/api/test", { name: "test" });
    expect(fetch).toHaveBeenCalledWith("/api/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "test" }),
      credentials: "include",
    });
  });

  it("throws on non-ok response", async () => {
    const mockResponse = new Response("Not Found", { status: 404, statusText: "Not Found" });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockResponse);

    await expect(apiRequest("GET", "/api/missing")).rejects.toThrow("404");
  });

  it("uses response text in error when available", async () => {
    const mockResponse = new Response("Custom error message", { status: 400 });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockResponse);

    await expect(apiRequest("GET", "/api/bad")).rejects.toThrow("Custom error message");
  });
});

describe("getQueryFn", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("fetches data and returns JSON", async () => {
    const data = { id: 1, name: "test" };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(data), { status: 200 })
    );

    const queryFn = getQueryFn({ on401: "throw" });
    const result = await queryFn({ queryKey: ["/api/items"], meta: undefined, signal: new AbortController().signal, pageParam: undefined, direction: undefined });
    expect(result).toEqual(data);
  });

  it("returns null on 401 with returnNull behavior", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("", { status: 401 })
    );

    const queryFn = getQueryFn({ on401: "returnNull" });
    const result = await queryFn({ queryKey: ["/api/me"], meta: undefined, signal: new AbortController().signal, pageParam: undefined, direction: undefined });
    expect(result).toBeNull();
  });

  it("throws on 401 with throw behavior", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Unauthorized", { status: 401, statusText: "Unauthorized" })
    );

    const queryFn = getQueryFn({ on401: "throw" });
    await expect(
      queryFn({ queryKey: ["/api/me"], meta: undefined, signal: new AbortController().signal, pageParam: undefined, direction: undefined })
    ).rejects.toThrow("401");
  });

  it("joins queryKey segments", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("{}", { status: 200 })
    );

    const queryFn = getQueryFn({ on401: "throw" });
    await queryFn({ queryKey: ["/api/items", "123"], meta: undefined, signal: new AbortController().signal, pageParam: undefined, direction: undefined });
    expect(fetch).toHaveBeenCalledWith("/api/items/123", { credentials: "include" });
  });
});

describe("queryClient", () => {
  it("is a QueryClient instance", () => {
    expect(queryClient).toBeDefined();
    expect(queryClient.getDefaultOptions()).toBeDefined();
  });

  it("has retry disabled", () => {
    const defaults = queryClient.getDefaultOptions();
    expect(defaults.queries?.retry).toBe(false);
    expect(defaults.mutations?.retry).toBe(false);
  });
});
