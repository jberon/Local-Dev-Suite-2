import { describe, it, expect } from "vitest";

describe("Chart", () => {
  it("exports chart components", async () => {
    const chartModule = await import("./chart");
    expect(chartModule.ChartContainer).toBeDefined();
    expect(chartModule.ChartTooltip).toBeDefined();
    expect(chartModule.ChartTooltipContent).toBeDefined();
    expect(chartModule.ChartLegend).toBeDefined();
    expect(chartModule.ChartLegendContent).toBeDefined();
  });

  it("exports ChartStyle component", async () => {
    const chartModule = await import("./chart");
    expect(chartModule.ChartStyle).toBeDefined();
  });
});
