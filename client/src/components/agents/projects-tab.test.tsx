import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ProjectsTab } from "./projects-tab";

vi.mock("./build-with-agent-button", () => ({
  BuildWithAgentButton: () => <button data-testid="mock-build-agent" />,
}));

describe("ProjectsTab", () => {
  const baseProps = {
    filteredProjects: [],
    statusMap: new Map(),
    search: "",
    filterStatus: "all" as const,
    sortField: "updatedAt" as const,
    sortOrder: "desc" as const,
    viewMode: "grid" as const,
    compareMode: false,
    compareSelection: [],
    isMobile: false,
    onSearchChange: vi.fn(),
    onFilterStatusChange: vi.fn(),
    onSortChange: vi.fn(),
    onViewModeChange: vi.fn(),
    onCompareModeCancel: vi.fn(),
    onCompareToggle: vi.fn(),
    onSelectProject: vi.fn(),
    onDuplicate: vi.fn(),
    onDeleteConfirm: vi.fn(),
    formatTimeAgo: (ts: number) => "1h ago",
  };

  it("renders empty state when no projects", () => {
    render(<ProjectsTab {...baseProps} />);
    expect(screen.getByText("No projects yet")).toBeInTheDocument();
  });

  it("renders search input", () => {
    render(<ProjectsTab {...baseProps} />);
    expect(screen.getByTestId("input-search-projects")).toBeInTheDocument();
  });

  it("renders projects when provided", () => {
    const projects = [
      { id: "p1", name: "Test Project", createdAt: Date.now(), updatedAt: Date.now(), messageCount: 0, fileCount: 5, hasCode: true },
    ];
    render(<ProjectsTab {...baseProps} filteredProjects={projects} />);
    expect(screen.getByText("Test Project")).toBeInTheDocument();
  });
});
