import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ActivityTab } from "./activity-tab";
import type { AgentEvent } from "@shared/agent-types";

describe("ActivityTab", () => {
  const baseProps = {
    events: [] as AgentEvent[],
    onSelectProject: vi.fn(),
    formatTimeAgo: (ts: number) => "1m ago",
  };

  it("renders empty state when no events", () => {
    render(<ActivityTab {...baseProps} />);
    expect(screen.getByTestId("card-no-activity")).toBeInTheDocument();
    expect(screen.getByText("No activity yet")).toBeInTheDocument();
  });

  it("renders events when provided", () => {
    const events: AgentEvent[] = [
      { id: "e1", projectId: "p1", projectName: "Test", type: "started", timestamp: Date.now(), message: "Build started" },
      { id: "e2", projectId: "p1", projectName: "Test", type: "completed", timestamp: Date.now(), message: "Build completed" },
    ];
    render(<ActivityTab {...baseProps} events={events} />);
    expect(screen.getByTestId("activity-feed")).toBeInTheDocument();
  });

  it("renders filter controls", () => {
    render(<ActivityTab {...baseProps} />);
    expect(screen.getByTestId("filter-event-types")).toBeInTheDocument();
  });
});
