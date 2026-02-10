import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ProjectCard } from "./project-card";

describe("ProjectCard", () => {
  const mockProject = {
    id: "p1",
    name: "Test Project",
    createdAt: Date.now() - 86400000,
    updatedAt: Date.now() - 3600000,
    messageCount: 5,
    fileCount: 10,
    hasCode: true,
  };

  const baseProps = {
    project: mockProject,
    viewMode: "grid" as const,
    statusMap: new Map(),
    compareMode: false,
    compareSelection: [],
    onSelectProject: vi.fn(),
    onCompareToggle: vi.fn(),
    onDeleteConfirm: vi.fn(),
    duplicateMutation: {
      mutate: vi.fn(),
      isPending: false,
    } as any,
    formatTimeAgo: (ts: number) => "1h ago",
  };

  it("renders project name in grid view", () => {
    render(<ProjectCard {...baseProps} />);
    expect(screen.getByTestId("card-project-overview-p1")).toBeInTheDocument();
    expect(screen.getByText("Test Project")).toBeInTheDocument();
  });

  it("renders project name in list view", () => {
    render(<ProjectCard {...baseProps} viewMode="list" />);
    expect(screen.getByTestId("card-project-overview-p1")).toBeInTheDocument();
    expect(screen.getByText("Test Project")).toBeInTheDocument();
  });

  it("shows generating badge when status is generating", () => {
    const statusMap = new Map([["p1", { projectId: "p1", status: "generating" as const, phase: "Planning", startedAt: Date.now(), completedAt: null, prompt: null, error: null }]]);
    render(<ProjectCard {...baseProps} statusMap={statusMap} />);
    expect(screen.getByTestId("badge-generating-p1")).toBeInTheDocument();
  });

  it("shows file count and message count", () => {
    render(<ProjectCard {...baseProps} viewMode="list" />);
    expect(screen.getByText("10 files")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
  });

  it("renders menu button", () => {
    render(<ProjectCard {...baseProps} />);
    expect(screen.getByTestId("button-project-menu-p1")).toBeInTheDocument();
  });
});
