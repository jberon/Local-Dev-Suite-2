import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { AgentsTab } from "./agents-tab";

vi.mock("./resource-bar", () => ({
  ResourceBar: () => <div data-testid="mock-resource-bar" />,
}));

vi.mock("./stats-row", () => ({
  StatsRow: () => <div data-testid="mock-stats-row" />,
}));

vi.mock("./model-pool-panel", () => ({
  ModelPoolPanel: () => <div data-testid="mock-model-pool" />,
}));

vi.mock("./agent-card", () => ({
  AgentCard: (props: any) => <div data-testid={`mock-agent-card-${props.job.id}`} />,
}));

vi.mock("./agent-history", () => ({
  AgentHistory: () => <div data-testid="mock-agent-history" />,
}));

describe("AgentsTab", () => {
  const baseProps = {
    activeJobs: [],
    completedJobs: [],
    allJobs: [],
    resources: undefined,
    queueStats: undefined,
    poolStats: undefined,
    expandedJob: null,
    dragOverJobId: null,
    onExpandToggle: vi.fn(),
    onSelectProject: vi.fn(),
    onCreateProject: vi.fn(),
    onPause: vi.fn(),
    onResume: vi.fn(),
    onRetry: vi.fn(),
    onCancel: vi.fn(),
    onClearCompleted: vi.fn(),
    onDragStart: vi.fn(),
    onDragOver: vi.fn(),
    onDragLeave: vi.fn(),
    onDrop: vi.fn(),
    onDragEnd: vi.fn(),
    onReorder: vi.fn(),
    formatDuration: (ms: number) => `${ms}ms`,
    formatModelName: (m: string | null) => m || "—",
  };

  it("renders empty state when no jobs", () => {
    render(<AgentsTab {...baseProps} />);
    expect(screen.getByTestId("card-no-active-agents")).toBeInTheDocument();
    expect(screen.getByTestId("text-empty-agents-title")).toHaveTextContent("No active agents");
  });

  it("renders create project button", () => {
    render(<AgentsTab {...baseProps} />);
    expect(screen.getByTestId("button-new-project-agents")).toBeInTheDocument();
  });
});
