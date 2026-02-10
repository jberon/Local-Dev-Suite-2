import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ProgressNarrative } from "./progress-narrative";
import type { AgentJob } from "@shared/agent-types";

const makeJob = (overrides: Partial<AgentJob> = {}): AgentJob => ({
  id: "job-1",
  projectId: "p1",
  projectName: "Test",
  prompt: "Build something",
  status: "running",
  phase: "Generating",
  progress: 50,
  priority: 1,
  queuedAt: Date.now(),
  startedAt: Date.now(),
  completedAt: null,
  model: null,
  preferredModel: null,
  slotId: null,
  tokensUsed: 0,
  retryCount: 0,
  maxRetries: 3,
  error: null,
  estimatedTimeMs: null,
  complexityScore: 5,
  generatedFiles: [],
  streamChunks: [],
  outputSummary: undefined,
  ...overrides,
});

describe("ProgressNarrative", () => {
  it("shows running narrative for active job", () => {
    render(<ProgressNarrative job={makeJob({ status: "running", phase: "Generating" })} />);
    expect(screen.getByText("Writing code based on the plan...")).toBeInTheDocument();
  });

  it("shows completed narrative", () => {
    render(<ProgressNarrative job={makeJob({ status: "completed", phase: "Completed" })} />);
    expect(screen.getByText("All done! Your code is ready.")).toBeInTheDocument();
  });

  it("shows failed narrative", () => {
    render(<ProgressNarrative job={makeJob({ status: "failed", phase: "Failed" })} />);
    expect(screen.getByText("Something went wrong during generation.")).toBeInTheDocument();
  });

  it("shows progress percentage for running jobs", () => {
    render(<ProgressNarrative job={makeJob({ status: "running", phase: "Building", progress: 75 })} />);
    expect(screen.getByText("75%")).toBeInTheDocument();
  });
});
