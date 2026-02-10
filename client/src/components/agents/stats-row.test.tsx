import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { StatsRow } from "./stats-row";
import type { QueueStats, AgentJob } from "@shared/agent-types";

vi.mock("./completion-chart", () => ({
  CompletionChart: () => <div data-testid="mock-completion-chart" />,
}));

const makeStats = (overrides: Partial<QueueStats> = {}): QueueStats => ({
  totalJobs: 10,
  runningJobs: 2,
  queuedJobs: 1,
  completedJobs: 7,
  failedJobs: 0,
  throughputPerHour: 5,
  avgCompletionTimeMs: 60000,
  ...overrides,
});

describe("StatsRow", () => {
  it("renders stats row container", () => {
    render(<StatsRow queueStats={makeStats()} jobs={[]} formatDuration={(ms) => `${ms}ms`} />);
    expect(screen.getByTestId("stats-row")).toBeInTheDocument();
  });

  it("shows throughput", () => {
    render(<StatsRow queueStats={makeStats()} jobs={[]} formatDuration={(ms) => `${ms}ms`} />);
    expect(screen.getByTestId("stat-throughput")).toHaveTextContent("5/hr");
  });

  it("shows completed count", () => {
    render(<StatsRow queueStats={makeStats()} jobs={[]} formatDuration={(ms) => `${ms}ms`} />);
    expect(screen.getByTestId("stat-completed")).toHaveTextContent("7 completed");
  });

  it("shows failed count when > 0", () => {
    render(<StatsRow queueStats={makeStats({ failedJobs: 3 })} jobs={[]} formatDuration={(ms) => `${ms}ms`} />);
    expect(screen.getByTestId("stat-failed")).toHaveTextContent("3 failed");
  });

  it("shows avg time when > 0", () => {
    render(<StatsRow queueStats={makeStats({ avgCompletionTimeMs: 90000 })} jobs={[]} formatDuration={(ms) => `${ms}ms`} />);
    expect(screen.getByTestId("stat-avg-time")).toBeInTheDocument();
  });
});
