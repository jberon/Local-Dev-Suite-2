import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { DashboardTab } from "./dashboard-tab";
import type { AnalyticsOverview } from "@shared/schema";

const makeOverview = (overrides: Partial<AnalyticsOverview> = {}): AnalyticsOverview => ({
  totalGenerations: 50,
  successfulGenerations: 45,
  failedGenerations: 5,
  successRate: 90,
  averageGenerationTime: 15000,
  templateUsage: { react: 20, vue: 15, angular: 10 },
  feedbackStats: { positive: 0, negative: 0 },
  recentTrends: [
    { date: "2026-02-01", generations: 10, successes: 9 },
    { date: "2026-02-02", generations: 8, successes: 7 },
  ],
  ...overrides,
});

describe("DashboardTab", () => {
  it("renders all four cards", () => {
    render(<DashboardTab overview={makeOverview()} />);
    expect(screen.getByTestId("card-template-usage")).toBeInTheDocument();
    expect(screen.getByTestId("card-recent-trends")).toBeInTheDocument();
    expect(screen.getByTestId("card-performance")).toBeInTheDocument();
    expect(screen.getByTestId("card-time-stats")).toBeInTheDocument();
  });

  it("shows template usage data", () => {
    render(<DashboardTab overview={makeOverview()} />);
    expect(screen.getByText("react")).toBeInTheDocument();
    expect(screen.getByText("vue")).toBeInTheDocument();
  });

  it("shows empty state when no template data", () => {
    render(<DashboardTab overview={makeOverview({ templateUsage: {} })} />);
    expect(screen.getByText("No template usage data yet")).toBeInTheDocument();
  });

  it("shows generation speed", () => {
    render(<DashboardTab overview={makeOverview()} />);
    expect(screen.getByText("15.0s")).toBeInTheDocument();
    expect(screen.getByText("Average time per generation")).toBeInTheDocument();
  });

  it("shows no data message when overview is undefined", () => {
    render(<DashboardTab overview={undefined} />);
    expect(screen.getByText("No template usage data yet")).toBeInTheDocument();
    expect(screen.getByText("No generation data yet")).toBeInTheDocument();
  });
});
