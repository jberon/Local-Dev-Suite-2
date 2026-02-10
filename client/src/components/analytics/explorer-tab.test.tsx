import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ExplorerTab } from "./explorer-tab";
import type { AnalyticsEvent } from "@shared/schema";

describe("ExplorerTab", () => {
  const baseProps = {
    filteredEvents: [] as AnalyticsEvent[],
    statusFilter: "all",
    onStatusFilterChange: vi.fn(),
  };

  it("renders event log title", () => {
    render(<ExplorerTab {...baseProps} />);
    expect(screen.getByText("Event Log")).toBeInTheDocument();
    expect(screen.getByText("Detailed history of all events")).toBeInTheDocument();
  });

  it("shows empty state when no events", () => {
    render(<ExplorerTab {...baseProps} />);
    expect(screen.getByText("No events match your filters")).toBeInTheDocument();
  });

  it("renders events when provided", () => {
    const events: AnalyticsEvent[] = [
      { id: "1", projectId: "p1", type: "generation_completed", data: {}, timestamp: Date.now() },
      { id: "2", projectId: "p2", type: "generation_failed", data: {}, timestamp: Date.now() },
    ];
    render(<ExplorerTab {...baseProps} filteredEvents={events} />);
    expect(screen.getByTestId("event-1")).toBeInTheDocument();
    expect(screen.getByTestId("event-2")).toBeInTheDocument();
  });

  it("renders status filter", () => {
    render(<ExplorerTab {...baseProps} />);
    expect(screen.getByTestId("select-status-filter")).toBeInTheDocument();
  });
});
