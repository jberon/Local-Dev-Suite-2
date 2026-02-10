import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { BatchLaunchConfirmStep } from "./batch-launch-confirm-step";

describe("BatchLaunchConfirmStep", () => {
  const baseProps = {
    selectedProjectNames: ["Project A", "Project B"],
    batchPrompt: "Build a REST API",
    estimating: false,
    estimate: undefined,
  };

  it("renders selected project names", () => {
    render(<BatchLaunchConfirmStep {...baseProps} />);
    expect(screen.getByTestId("summary-project-list")).toBeInTheDocument();
    expect(screen.getByText("Project A")).toBeInTheDocument();
    expect(screen.getByText("Project B")).toBeInTheDocument();
  });

  it("renders prompt text", () => {
    render(<BatchLaunchConfirmStep {...baseProps} />);
    expect(screen.getByTestId("summary-prompt-text")).toHaveTextContent("Build a REST API");
  });

  it("shows loading skeletons when estimating", () => {
    render(<BatchLaunchConfirmStep {...baseProps} estimating={true} />);
    expect(screen.getByTestId("estimation-loading")).toBeInTheDocument();
  });

  it("shows estimation results when available", () => {
    const estimate = {
      time: { estimatedMinutes: 10, batches: 2, maxConcurrent: 3 },
      resources: { estimatedMemoryGB: 8, availableMemoryGB: 16, modelSlotsNeeded: 2, modelSlotsAvailable: 4, willQueue: false },
      complexity: { level: "Medium", average: 5 },
      queue: { currentlyQueued: 0, currentlyRunning: 0 },
    };
    render(<BatchLaunchConfirmStep {...baseProps} estimate={estimate} />);
    expect(screen.getByTestId("estimation-results")).toBeInTheDocument();
    expect(screen.getByTestId("estimation-time-value")).toHaveTextContent("~10 min");
  });

  it("shows unavailable message when no estimate", () => {
    render(<BatchLaunchConfirmStep {...baseProps} />);
    expect(screen.getByTestId("estimation-unavailable")).toBeInTheDocument();
  });
});
