import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MetricsDashboard } from "./metrics-dashboard";

vi.mock("@tanstack/react-query", () => ({
  useQuery: vi.fn().mockReturnValue({
    data: {
      summary: {
        totalJobs: 20,
        totalCompleted: 18,
        totalFailed: 2,
        successRate: 90,
        avgCompletionTimeMs: 45000,
        totalTokens: 5000,
        totalFiles: 100,
      },
      modelUsage: { "test-model": { total: 20, completed: 18, failed: 2, avgTimeMs: 45000 } },
      complexityDistribution: { low: 5, medium: 10, high: 5 },
      recent: { last24h: 5, hourlyThroughput: [] },
    },
    isLoading: false,
  }),
}));

describe("MetricsDashboard", () => {
  it("renders the dashboard container", () => {
    render(<MetricsDashboard />);
    expect(screen.getByTestId("metrics-dashboard")).toBeInTheDocument();
  });

  it("shows summary cards", () => {
    render(<MetricsDashboard />);
    expect(screen.getByTestId("metrics-summary-cards")).toBeInTheDocument();
  });

  it("shows model usage card", () => {
    render(<MetricsDashboard />);
    expect(screen.getByTestId("metrics-model-usage")).toBeInTheDocument();
  });
});
