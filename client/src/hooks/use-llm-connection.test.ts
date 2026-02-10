import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useLLMConnection } from "./use-llm-connection";

describe("useLLMConnection", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns initial state", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ active: false }))
    );

    const { result } = renderHook(() =>
      useLLMConnection({ endpoint: "http://localhost:1234", pollInterval: 60000 })
    );
    expect(result.current.isConnected).toBeNull();
    expect(result.current.loadedModel).toBeNull();
    expect(result.current.availableModels).toEqual([]);
  });

  it("checks connection and updates state", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ active: false })))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        connected: true,
        models: ["model-a", "model-b"],
      })));

    vi.useRealTimers();
    const { result } = renderHook(() =>
      useLLMConnection({ endpoint: "http://localhost:1234", pollInterval: 60000 })
    );

    await waitFor(() => {
      expect(result.current.isConnected).toBe(true);
    });
    expect(result.current.availableModels).toEqual(["model-a", "model-b"]);
    expect(result.current.loadedModel).toBe("model-a");
  });

  it("sets connected false on fetch error", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network error"));

    vi.useRealTimers();
    const { result } = renderHook(() =>
      useLLMConnection({ endpoint: "http://localhost:1234", pollInterval: 60000 })
    );

    await waitFor(() => {
      expect(result.current.isConnected).toBe(false);
    });
  });

  it("handles test mode active", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ active: true, connected: true, model: "gpt-4o" }))
    );

    vi.useRealTimers();
    const { result } = renderHook(() =>
      useLLMConnection({ endpoint: "http://localhost:1234", pollInterval: 60000 })
    );

    await waitFor(() => {
      expect(result.current.testModeActive).toBe(true);
      expect(result.current.testModeConnected).toBe(true);
      expect(result.current.isConnected).toBe(true);
      expect(result.current.loadedModel).toBe("gpt-4o");
    });
  });

  it("exports checkConnection function", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ active: false }))
    );

    const { result } = renderHook(() =>
      useLLMConnection({ endpoint: "http://localhost:1234" })
    );
    expect(typeof result.current.checkConnection).toBe("function");
  });
});
