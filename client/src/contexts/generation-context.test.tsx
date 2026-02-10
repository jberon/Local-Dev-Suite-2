import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { GenerationProvider, useGeneration } from "./generation-context";

function TestConsumer() {
  const ctx = useGeneration();
  return (
    <div>
      <span data-testid="isGenerating">{String(ctx.isGenerating)}</span>
      <span data-testid="generationPhase">{ctx.generationPhase ?? "null"}</span>
      <span data-testid="streamingCode">{ctx.streamingCode}</span>
      <span data-testid="showCelebration">{String(ctx.showCelebration)}</span>
      <span data-testid="lastError">{ctx.lastError ? ctx.lastError.message : "null"}</span>
      <button data-testid="btn-generating" onClick={() => ctx.setIsGenerating(true)} />
      <button data-testid="btn-phase" onClick={() => ctx.setGenerationPhase("building")} />
      <button data-testid="btn-code" onClick={() => ctx.setStreamingCode("const x = 1;")} />
      <button data-testid="btn-celebrate" onClick={() => ctx.setShowCelebration(true)} />
      <button data-testid="btn-error" onClick={() => ctx.setLastError({ message: "fail", prompt: "test" })} />
      <button data-testid="btn-clear-error" onClick={() => ctx.setLastError(null)} />
    </div>
  );
}

describe("GenerationContext", () => {
  it("provides default values", () => {
    render(
      <GenerationProvider>
        <TestConsumer />
      </GenerationProvider>
    );
    expect(screen.getByTestId("isGenerating").textContent).toBe("false");
    expect(screen.getByTestId("generationPhase").textContent).toBe("null");
    expect(screen.getByTestId("streamingCode").textContent).toBe("");
    expect(screen.getByTestId("showCelebration").textContent).toBe("false");
    expect(screen.getByTestId("lastError").textContent).toBe("null");
  });

  it("renders children", () => {
    render(
      <GenerationProvider>
        <div data-testid="child">content</div>
      </GenerationProvider>
    );
    expect(screen.getByTestId("child")).toBeInTheDocument();
  });

  it("updates isGenerating", () => {
    render(
      <GenerationProvider>
        <TestConsumer />
      </GenerationProvider>
    );
    act(() => { screen.getByTestId("btn-generating").click(); });
    expect(screen.getByTestId("isGenerating").textContent).toBe("true");
  });

  it("updates generationPhase", () => {
    render(
      <GenerationProvider>
        <TestConsumer />
      </GenerationProvider>
    );
    act(() => { screen.getByTestId("btn-phase").click(); });
    expect(screen.getByTestId("generationPhase").textContent).toBe("building");
  });

  it("updates streamingCode", () => {
    render(
      <GenerationProvider>
        <TestConsumer />
      </GenerationProvider>
    );
    act(() => { screen.getByTestId("btn-code").click(); });
    expect(screen.getByTestId("streamingCode").textContent).toBe("const x = 1;");
  });

  it("updates showCelebration", () => {
    render(
      <GenerationProvider>
        <TestConsumer />
      </GenerationProvider>
    );
    act(() => { screen.getByTestId("btn-celebrate").click(); });
    expect(screen.getByTestId("showCelebration").textContent).toBe("true");
  });

  it("updates and clears lastError", () => {
    render(
      <GenerationProvider>
        <TestConsumer />
      </GenerationProvider>
    );
    act(() => { screen.getByTestId("btn-error").click(); });
    expect(screen.getByTestId("lastError").textContent).toBe("fail");
    act(() => { screen.getByTestId("btn-clear-error").click(); });
    expect(screen.getByTestId("lastError").textContent).toBe("null");
  });

  it("throws when useGeneration is used outside provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<TestConsumer />)).toThrow(
      "useGeneration must be used within a GenerationProvider"
    );
    spy.mockRestore();
  });
});
