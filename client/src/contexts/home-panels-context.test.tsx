import { describe, it, expect, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { HomePanelsProvider, useHomePanels } from "./home-panels-context";

function TestConsumer() {
  const ctx = useHomePanels();
  return (
    <div>
      <span data-testid="showFileExplorer">{String(ctx.showFileExplorer)}</span>
      <span data-testid="showDatabasePanel">{String(ctx.showDatabasePanel)}</span>
      <span data-testid="showAIInsights">{String(ctx.showAIInsights)}</span>
      <span data-testid="showHomeSettings">{String(ctx.showHomeSettings)}</span>
      <button data-testid="toggle-file" onClick={() => ctx.togglePanel("showFileExplorer")} />
      <button data-testid="set-db-true" onClick={() => ctx.setPanel("showDatabasePanel", true)} />
      <button data-testid="set-db-false" onClick={() => ctx.setPanel("showDatabasePanel", false)} />
      <button data-testid="close-all" onClick={() => ctx.closeAllPanels()} />
    </div>
  );
}

describe("HomePanelsContext", () => {
  it("provides default values with all panels closed", () => {
    render(
      <HomePanelsProvider>
        <TestConsumer />
      </HomePanelsProvider>
    );
    expect(screen.getByTestId("showFileExplorer").textContent).toBe("false");
    expect(screen.getByTestId("showDatabasePanel").textContent).toBe("false");
    expect(screen.getByTestId("showAIInsights").textContent).toBe("false");
    expect(screen.getByTestId("showHomeSettings").textContent).toBe("false");
  });

  it("renders children", () => {
    render(
      <HomePanelsProvider>
        <div data-testid="child">content</div>
      </HomePanelsProvider>
    );
    expect(screen.getByTestId("child")).toBeInTheDocument();
  });

  it("toggles a panel on and off", () => {
    render(
      <HomePanelsProvider>
        <TestConsumer />
      </HomePanelsProvider>
    );
    act(() => { screen.getByTestId("toggle-file").click(); });
    expect(screen.getByTestId("showFileExplorer").textContent).toBe("true");
    act(() => { screen.getByTestId("toggle-file").click(); });
    expect(screen.getByTestId("showFileExplorer").textContent).toBe("false");
  });

  it("sets a panel to a specific value", () => {
    render(
      <HomePanelsProvider>
        <TestConsumer />
      </HomePanelsProvider>
    );
    act(() => { screen.getByTestId("set-db-true").click(); });
    expect(screen.getByTestId("showDatabasePanel").textContent).toBe("true");
    act(() => { screen.getByTestId("set-db-false").click(); });
    expect(screen.getByTestId("showDatabasePanel").textContent).toBe("false");
  });

  it("closes all panels", () => {
    render(
      <HomePanelsProvider>
        <TestConsumer />
      </HomePanelsProvider>
    );
    act(() => { screen.getByTestId("toggle-file").click(); });
    act(() => { screen.getByTestId("set-db-true").click(); });
    expect(screen.getByTestId("showFileExplorer").textContent).toBe("true");
    expect(screen.getByTestId("showDatabasePanel").textContent).toBe("true");
    act(() => { screen.getByTestId("close-all").click(); });
    expect(screen.getByTestId("showFileExplorer").textContent).toBe("false");
    expect(screen.getByTestId("showDatabasePanel").textContent).toBe("false");
  });

  it("throws when useHomePanels is used outside provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<TestConsumer />)).toThrow(
      "useHomePanels must be used within a HomePanelsProvider"
    );
    spy.mockRestore();
  });
});
