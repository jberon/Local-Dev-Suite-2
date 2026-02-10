import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { TestModeCard, type TestModeStatus } from "./test-mode-card";

describe("TestModeCard", () => {
  const mockStatus: TestModeStatus = {
    available: true,
    active: false,
    connected: false,
  };

  it("renders without crashing when available", () => {
    const mockOnToggle = vi.fn();

    render(
      <TestModeCard
        status={mockStatus}
        loading={false}
        onToggle={mockOnToggle}
      />
    );

    expect(screen.getByText(/Test Mode/i)).toBeInTheDocument();
  });

  it("does not render when not available", () => {
    const mockOnToggle = vi.fn();
    const unavailableStatus: TestModeStatus = {
      available: false,
      active: false,
      connected: false,
    };

    const { container } = render(
      <TestModeCard
        status={unavailableStatus}
        loading={false}
        onToggle={mockOnToggle}
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it("displays test mode switch", () => {
    const mockOnToggle = vi.fn();

    render(
      <TestModeCard
        status={mockStatus}
        loading={false}
        onToggle={mockOnToggle}
      />
    );

    expect(screen.getByTestId("switch-test-mode")).toBeInTheDocument();
  });

  it("displays test mode description", () => {
    const mockOnToggle = vi.fn();

    render(
      <TestModeCard
        status={mockStatus}
        loading={false}
        onToggle={mockOnToggle}
      />
    );

    expect(
      screen.getByText(/Use Replit AI \(OpenAI\) for testing/i)
    ).toBeInTheDocument();
  });

  it("displays active badge when test mode active", () => {
    const mockOnToggle = vi.fn();
    const activeStatus: TestModeStatus = {
      available: true,
      active: true,
      connected: true,
      model: "gpt-4",
    };

    render(
      <TestModeCard
        status={activeStatus}
        loading={false}
        onToggle={mockOnToggle}
      />
    );

    expect(screen.getByText(/Active/i)).toBeInTheDocument();
  });

  it("displays connected status when active and connected", () => {
    const mockOnToggle = vi.fn();
    const connectedStatus: TestModeStatus = {
      available: true,
      active: true,
      connected: true,
      model: "gpt-4",
    };

    render(
      <TestModeCard
        status={connectedStatus}
        loading={false}
        onToggle={mockOnToggle}
      />
    );

    expect(screen.getByText(/Connected and ready/i)).toBeInTheDocument();
  });

  it("displays error message when active but not connected", () => {
    const mockOnToggle = vi.fn();
    const errorStatus: TestModeStatus = {
      available: true,
      active: true,
      connected: false,
      error: "Connection failed",
    };

    render(
      <TestModeCard
        status={errorStatus}
        loading={false}
        onToggle={mockOnToggle}
      />
    );

    expect(screen.getByText(/Connection failed/i)).toBeInTheDocument();
  });

  it("disables switch when loading", () => {
    const mockOnToggle = vi.fn();

    render(
      <TestModeCard
        status={mockStatus}
        loading={true}
        onToggle={mockOnToggle}
      />
    );

    expect(screen.getByTestId("switch-test-mode")).toBeDisabled();
  });

  it("displays loading spinner when loading", () => {
    const mockOnToggle = vi.fn();

    render(
      <TestModeCard
        status={mockStatus}
        loading={true}
        onToggle={mockOnToggle}
      />
    );

    const svg = screen.getByTestId("switch-test-mode").parentElement?.querySelector("svg");
    expect(svg).toBeInTheDocument();
  });
});
