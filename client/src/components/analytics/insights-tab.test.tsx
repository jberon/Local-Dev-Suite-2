import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { InsightsTab } from "./insights-tab";
import type { Insight } from "@shared/schema";

describe("InsightsTab", () => {
  const baseProps = {
    insights: [] as Insight[],
    insightsLoading: false,
    overview: undefined,
    isGenerating: false,
    onGenerateInsights: vi.fn(),
  };

  it("renders empty state when no insights", () => {
    render(<InsightsTab {...baseProps} />);
    expect(screen.getByText("Start generating apps to see AI-powered insights about your usage.")).toBeInTheDocument();
  });

  it("shows loading skeleton when loading", () => {
    render(<InsightsTab {...baseProps} insightsLoading={true} />);
    const cards = document.querySelectorAll(".animate-pulse");
    expect(cards.length).toBeGreaterThan(0);
  });

  it("shows generating state", () => {
    render(<InsightsTab {...baseProps} isGenerating={true} />);
    expect(screen.getByText("Analyzing your data with AI...")).toBeInTheDocument();
  });

  it("renders insights when provided", () => {
    const insights: Insight[] = [
      { id: "1", type: "pattern", title: "High success rate", description: "Your builds are doing well", actionable: true, priority: "medium", generatedAt: Date.now(), data: {} },
    ];
    render(<InsightsTab {...baseProps} insights={insights} />);
    expect(screen.getByTestId("insight-1")).toBeInTheDocument();
    expect(screen.getByText("High success rate")).toBeInTheDocument();
  });
});
