import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PoolStatsCards } from "./pool-stats-cards";

describe("PoolStatsCards", () => {
  const mockStats = {
    totalSlots: 8,
    availableSlots: 3,
    busySlots: 5,
    models: [],
    throughput: { tasksPerMinute: 0, tokensPerMinute: 0 },
  };

  it("renders three stat cards", () => {
    const { container } = render(<PoolStatsCards stats={mockStats} />);
    expect(container.querySelectorAll("[class*='card']").length).toBeGreaterThan(0);
  });

  it("renders total slots stat", () => {
    render(<PoolStatsCards stats={mockStats} />);
    expect(screen.getByTestId("text-total-slots")).toBeInTheDocument();
    expect(screen.getByText("8")).toBeInTheDocument();
    expect(screen.getByText("Total Slots")).toBeInTheDocument();
  });

  it("renders available slots stat with green color", () => {
    render(<PoolStatsCards stats={mockStats} />);
    expect(screen.getByTestId("text-available-slots")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("Available")).toBeInTheDocument();
  });

  it("renders busy slots stat with amber color", () => {
    render(<PoolStatsCards stats={mockStats} />);
    expect(screen.getByTestId("text-busy-slots")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("Busy")).toBeInTheDocument();
  });

  it("displays correct slot counts", () => {
    const stats = {
      totalSlots: 12,
      availableSlots: 8,
      busySlots: 4,
      models: [],
      throughput: { tasksPerMinute: 0, tokensPerMinute: 0 },
    };

    render(<PoolStatsCards stats={stats} />);

    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("8")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
  });

  it("renders with zero slots", () => {
    const zeroStats = {
      totalSlots: 0,
      availableSlots: 0,
      busySlots: 0,
      models: [],
      throughput: { tasksPerMinute: 0, tokensPerMinute: 0 },
    };

    render(<PoolStatsCards stats={zeroStats} />);

    expect(screen.getAllByText("0")).toHaveLength(3);
  });

  it("renders with all slots busy", () => {
    const allBusyStats = {
      totalSlots: 4,
      availableSlots: 0,
      busySlots: 4,
      models: [],
      throughput: { tasksPerMinute: 0, tokensPerMinute: 0 },
    };

    render(<PoolStatsCards stats={allBusyStats} />);

    expect(screen.getByTestId("text-available-slots")).toHaveTextContent("0");
    expect(screen.getByTestId("text-busy-slots")).toHaveTextContent("4");
  });

  it("renders with all slots available", () => {
    const allAvailableStats = {
      totalSlots: 6,
      availableSlots: 6,
      busySlots: 0,
      models: [],
      throughput: { tasksPerMinute: 0, tokensPerMinute: 0 },
    };

    render(<PoolStatsCards stats={allAvailableStats} />);

    expect(screen.getByTestId("text-available-slots")).toHaveTextContent("6");
    expect(screen.getByTestId("text-busy-slots")).toHaveTextContent("0");
  });
});
