import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { CompletionChart } from "./completion-chart";
import type { AgentJob } from "@shared/agent-types";

const makeJob = (id: string, startedAt: number, completedAt: number): Partial<AgentJob> => ({
  id,
  status: "completed",
  startedAt,
  completedAt,
});

describe("CompletionChart", () => {
  it("returns null when fewer than 2 completed jobs", () => {
    const { container } = render(<CompletionChart jobs={[]} />);
    expect(container.innerHTML).toBe("");
  });

  it("renders chart when there are enough completed jobs", () => {
    const now = Date.now();
    const jobs = Array.from({ length: 5 }, (_, i) =>
      makeJob(`job-${i}`, now - (i + 1) * 60000, now - i * 60000)
    ) as AgentJob[];
    render(<CompletionChart jobs={jobs} />);
    expect(screen.getByTestId("chart-completion-times")).toBeInTheDocument();
    expect(screen.getByTestId("sparkline-svg")).toBeInTheDocument();
  });

  it("shows last completion time", () => {
    const now = Date.now();
    const jobs = [
      makeJob("j1", now - 120000, now - 60000),
      makeJob("j2", now - 60000, now),
    ] as AgentJob[];
    render(<CompletionChart jobs={jobs} />);
    expect(screen.getByTestId("text-last-completion-time")).toBeInTheDocument();
  });
});
