import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { BatchLaunchWizard } from "./batch-launch-wizard";

vi.mock("@tanstack/react-query", () => ({
  useQuery: vi.fn().mockReturnValue({ data: undefined, isLoading: false }),
}));

vi.mock("@/lib/queryClient", () => ({
  apiRequest: vi.fn(),
}));

vi.mock("./batch-launch-confirm-step", () => ({
  BatchLaunchConfirmStep: () => <div data-testid="mock-confirm-step" />,
}));

describe("BatchLaunchWizard", () => {
  const baseProps = {
    open: true,
    onOpenChange: vi.fn(),
    projects: [
      { id: "p1", name: "Project 1", createdAt: Date.now(), updatedAt: Date.now(), messageCount: 0, fileCount: 0, hasCode: false },
      { id: "p2", name: "Project 2", createdAt: Date.now(), updatedAt: Date.now(), messageCount: 0, fileCount: 0, hasCode: true },
    ],
    statusMap: new Map(),
    resources: undefined,
    batchSelectedProjects: new Set<string>(),
    batchPrompt: "",
    batchSearchFilter: "",
    batchFilteredProjects: [],
    isPending: false,
    onBatchProjectToggle: vi.fn(),
    onBatchPromptChange: vi.fn(),
    onBatchSearchFilterChange: vi.fn(),
    onBatchLaunch: vi.fn(),
    onClose: vi.fn(),
  };

  it("renders dialog with title", () => {
    render(<BatchLaunchWizard {...baseProps} />);
    expect(screen.getByText("Batch Launch Agents")).toBeInTheDocument();
  });

  it("shows step 1 content", () => {
    render(<BatchLaunchWizard {...baseProps} />);
    expect(screen.getByTestId("wizard-step-1-content")).toBeInTheDocument();
  });

  it("does not render when closed", () => {
    const { container } = render(<BatchLaunchWizard {...baseProps} open={false} />);
    expect(container.querySelector('[role="dialog"]')).not.toBeInTheDocument();
  });
});
