import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PortfolioTab } from "./portfolio-tab";

vi.mock("wouter", () => ({
  Link: ({ children, ...props }: any) => <a {...props}>{children}</a>,
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

describe("PortfolioTab", () => {
  it("returns null when no inventory and not loading", () => {
    const { container } = render(
      <PortfolioTab codeInventory={undefined} inventoryLoading={false} />
    );
    expect(container.innerHTML).toBe("");
  });

  it("shows loading skeletons when loading", () => {
    render(<PortfolioTab codeInventory={undefined} inventoryLoading={true} />);
    const cards = document.querySelectorAll(".animate-pulse");
    expect(cards.length).toBeGreaterThan(0);
  });

  it("renders portfolio stats when data available", () => {
    const inventory = {
      summary: {
        totalProjects: 5,
        projectsWithCode: 4,
        totalFiles: 50,
        totalLines: 5000,
        totalSize: 100000,
        averageLinesPerProject: 1000,
      },
      languageBreakdown: {
        typescript: { lines: 3000, files: 30, projects: 4 },
      },
      projects: [],
    };
    render(<PortfolioTab codeInventory={inventory} inventoryLoading={false} />);
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("50")).toBeInTheDocument();
  });
});
