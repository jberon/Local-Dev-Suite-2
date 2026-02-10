import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { AgentCard } from "./agent-card";
import type { AgentJob } from "@shared/agent-types";

vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: any) => <>{children}</>,
  TooltipTrigger: ({ children }: any) => <>{children}</>,
  TooltipContent: ({ children }: any) => <span>{children}</span>,
}));

const makeJob = (overrides: Partial<AgentJob> = {}): AgentJob => ({
  id: "job-1",
  projectId: "p1",
  projectName: "Test Project",
  prompt: "Build a web app",
  status: "running",
  phase: "Generating",
  progress: 50,
  priority: 1,
  queuedAt: Date.now() - 60000,
  startedAt: Date.now() - 30000,
  completedAt: null,
  model: "test-model",
  preferredModel: null,
  slotId: null,
  tokensUsed: 100,
  retryCount: 0,
  maxRetries: 3,
  error: null,
  estimatedTimeMs: 60000,
  complexityScore: 5,
  generatedFiles: [],
  streamChunks: [],
  outputSummary: undefined,
  ...overrides,
});

describe("AgentCard", () => {
  const baseProps = {
    job: makeJob(),
    expandedJob: null,
    dragOverJobId: null,
    onExpandToggle: vi.fn(),
    onSelectProject: vi.fn(),
    onPause: vi.fn(),
    onResume: vi.fn(),
    onRetry: vi.fn(),
    onCancel: vi.fn(),
    onDragStart: vi.fn(),
    onDragOver: vi.fn(),
    onDragLeave: vi.fn(),
    onDrop: vi.fn(),
    onDragEnd: vi.fn(),
    formatDuration: (ms: number) => `${Math.floor(ms / 1000)}s`,
    formatModelName: (m: string | null) => m || "—",
  };

  it("renders job card with project name", () => {
    render(<AgentCard {...baseProps} />);
    expect(screen.getByTestId("card-agent-job-job-1")).toBeInTheDocument();
    expect(screen.getByText("Test Project")).toBeInTheDocument();
  });

  it("shows expand toggle button", () => {
    render(<AgentCard {...baseProps} />);
    expect(screen.getByTestId("button-expand-agent-job-1")).toBeInTheDocument();
  });

  it("shows model badge", () => {
    render(<AgentCard {...baseProps} />);
    expect(screen.getByTestId("badge-model-job-1")).toBeInTheDocument();
  });

  it("shows expanded details when expanded", () => {
    render(<AgentCard {...baseProps} expandedJob="job-1" />);
    expect(screen.getByTestId("expanded-details-job-1")).toBeInTheDocument();
    expect(screen.getByTestId("badge-status-job-1")).toBeInTheDocument();
  });
});
