import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ConsoleTabContent } from "./console-tab";

describe("ConsoleTabContent", () => {
  it("renders empty state when no logs", () => {
    render(<ConsoleTabContent consoleLogs={[]} onClear={vi.fn()} />);
    expect(screen.getByText("No console output yet")).toBeInTheDocument();
    expect(screen.getByText("Run your app to see logs here")).toBeInTheDocument();
  });

  it("renders console logs", () => {
    const logs = [
      { id: "1", type: "log" as const, message: "Hello world", timestamp: Date.now() },
      { id: "2", type: "error" as const, message: "Something failed", timestamp: Date.now() },
    ];
    render(<ConsoleTabContent consoleLogs={logs} onClear={vi.fn()} />);
    expect(screen.getByText("Hello world")).toBeInTheDocument();
    expect(screen.getByText("Something failed")).toBeInTheDocument();
  });

  it("renders clear button", () => {
    render(<ConsoleTabContent consoleLogs={[]} onClear={vi.fn()} />);
    expect(screen.getByTestId("button-clear-console")).toBeInTheDocument();
  });
});
