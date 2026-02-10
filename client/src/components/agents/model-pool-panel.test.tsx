import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ModelPoolPanel } from "./model-pool-panel";
import type { PoolStats } from "@shared/agent-types";

const makePoolStats = (overrides: Partial<PoolStats> = {}): PoolStats => ({
  totalSlots: 4,
  availableSlots: 2,
  busySlots: 2,
  models: [
    {
      model: "test-model-1",
      totalSlots: 2,
      busySlots: 1,
      avgLatencyMs: 5000,
      completedTasks: 10,
      endpoint: "https://api.example.com/v1",
    },
  ],
  throughput: { tasksPerMinute: 2, tokensPerMinute: 500 },
  ...overrides,
});

describe("ModelPoolPanel", () => {
  it("returns null when no models", () => {
    const stats = makePoolStats({ models: [] });
    const { container } = render(
      <ModelPoolPanel poolStats={stats} formatModelName={(m) => m || "—"} />
    );
    expect(container.innerHTML).toBe("");
  });

  it("renders model pool card", () => {
    render(
      <ModelPoolPanel poolStats={makePoolStats()} formatModelName={(m) => m || "—"} />
    );
    expect(screen.getByTestId("card-model-pool")).toBeInTheDocument();
    expect(screen.getByText("Available Models")).toBeInTheDocument();
  });

  it("shows slot utilization", () => {
    render(
      <ModelPoolPanel poolStats={makePoolStats()} formatModelName={(m) => m || "—"} />
    );
    expect(screen.getByText("2/4 busy")).toBeInTheDocument();
    expect(screen.getByText("Overall Utilization")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
  });

  it("renders individual model cards", () => {
    render(
      <ModelPoolPanel poolStats={makePoolStats()} formatModelName={(m) => m || "—"} />
    );
    expect(screen.getByTestId("card-model-0")).toBeInTheDocument();
  });
});
