import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { QuickStatsGrid } from "./quick-stats-grid";
import type { AnalyticsOverview } from "@shared/schema";

const makeOverview = (): AnalyticsOverview => ({
  totalGenerations: 100,
  successfulGenerations: 85,
  failedGenerations: 15,
  successRate: 85,
  averageGenerationTime: 20000,
  templateUsage: {},
  feedbackStats: { positive: 0, negative: 0 },
  recentTrends: [],
});

describe("QuickStatsGrid", () => {
  it("returns null when no overview and not loading", () => {
    const { container } = render(
      <QuickStatsGrid overview={undefined} overviewLoading={false} selectedMetric={null} onMetricSelect={vi.fn()} />
    );
    expect(container.innerHTML).toBe("");
  });

  it("shows loading skeletons when loading", () => {
    render(
      <QuickStatsGrid overview={undefined} overviewLoading={true} selectedMetric={null} onMetricSelect={vi.fn()} />
    );
    const cards = document.querySelectorAll(".animate-pulse");
    expect(cards.length).toBe(4);
  });

  it("renders all stat cards with data", () => {
    render(
      <QuickStatsGrid overview={makeOverview()} overviewLoading={false} selectedMetric={null} onMetricSelect={vi.fn()} />
    );
    expect(screen.getByTestId("metric-total-generations")).toBeInTheDocument();
    expect(screen.getByTestId("metric-success-rate")).toBeInTheDocument();
    expect(screen.getByText("100")).toBeInTheDocument();
    expect(screen.getByText("85.0%")).toBeInTheDocument();
  });

  it("highlights selected metric", () => {
    render(
      <QuickStatsGrid overview={makeOverview()} overviewLoading={false} selectedMetric="generations" onMetricSelect={vi.fn()} />
    );
    const card = screen.getByTestId("metric-total-generations");
    expect(card.className).toContain("ring-2");
  });
});
