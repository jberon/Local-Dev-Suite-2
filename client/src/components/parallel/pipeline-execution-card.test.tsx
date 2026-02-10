import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PipelineExecutionCard } from "./pipeline-execution-card";

describe("PipelineExecutionCard", () => {
  const mockExecState = {
    pipelineId: "pipe-1",
    speedup: 2.5,
    wallClockMs: 5000,
    totalCpuMs: 12500,
    activeStreams: [],
    completedStreams: [],
    lookaheadQueue: [],
    qualityQueue: [],
    poolStats: { totalSlots: 0, busySlots: 0, availableSlots: 0, models: [], throughput: { tasksPerMinute: 0, tokensPerMinute: 0 } },
  };

  it("renders card header", () => {
    render(<PipelineExecutionCard execState={mockExecState} />);
    expect(screen.getByText("Pipeline Execution")).toBeInTheDocument();
  });

  it("renders speedup metric", () => {
    render(<PipelineExecutionCard execState={mockExecState} />);
    expect(screen.getByTestId("text-speedup")).toBeInTheDocument();
    expect(screen.getByText("2.5x")).toBeInTheDocument();
  });

  it("renders wall clock time", () => {
    render(<PipelineExecutionCard execState={mockExecState} />);
    expect(screen.getByText("Wall Clock")).toBeInTheDocument();
  });

  it("renders total CPU time", () => {
    render(<PipelineExecutionCard execState={mockExecState} />);
    expect(screen.getByText("CPU Time")).toBeInTheDocument();
  });

  it("renders active streams section when there are active streams", () => {
    const execStateWithActive = {
      ...mockExecState,
      activeStreams: [
        {
          id: "stream-1",
          type: "generation" as const,
          chunkTitle: "Component.tsx",
          status: "active" as const,
          tokensUsed: 450,
        },
      ],
    };

    render(<PipelineExecutionCard execState={execStateWithActive as any} />);

    expect(screen.getByText("Active Streams")).toBeInTheDocument();
    expect(screen.getByText("Component.tsx")).toBeInTheDocument();
  });

  it("renders completed streams section when there are completed streams", () => {
    const execStateWithCompleted = {
      ...mockExecState,
      completedStreams: [
        {
          id: "stream-1",
          type: "generation" as const,
          chunkTitle: "index.ts",
          status: "completed" as const,
          tokensUsed: 200,
        },
      ],
    };

    render(<PipelineExecutionCard execState={execStateWithCompleted as any} />);

    expect(screen.getByText(/Completed \(1\)/)).toBeInTheDocument();
    expect(screen.getByText("index.ts")).toBeInTheDocument();
  });

  it("renders only last 5 completed streams", () => {
    const completedStreams = Array.from({ length: 10 }, (_, i) => ({
      id: `stream-${i}`,
      type: "generation" as const,
      chunkTitle: `file-${i}.ts`,
      status: "completed" as const,
      tokensUsed: 100,
    }));

    const execStateWithMany = {
      ...mockExecState,
      completedStreams,
    };

    render(<PipelineExecutionCard execState={execStateWithMany as any} />);

    expect(screen.getByText("file-9.ts")).toBeInTheDocument();
    expect(screen.queryByText("file-0.ts")).not.toBeInTheDocument();
  });

  it("renders completed with green check mark", () => {
    const execStateWithCompleted = {
      ...mockExecState,
      completedStreams: [
        {
          id: "stream-1",
          type: "generation" as const,
          chunkTitle: "test.ts",
          status: "completed" as const,
          tokensUsed: 150,
        },
      ],
    };

    render(<PipelineExecutionCard execState={execStateWithCompleted as any} />);

    expect(screen.getByText("test.ts")).toBeInTheDocument();
  });

  it("renders failed stream with x mark", () => {
    const execStateWithFailed = {
      ...mockExecState,
      completedStreams: [
        {
          id: "stream-1",
          type: "generation" as const,
          chunkTitle: "failed.ts",
          status: "failed" as const,
          tokensUsed: 100,
        },
      ],
    };

    render(<PipelineExecutionCard execState={execStateWithFailed as any} />);

    expect(screen.getByText("failed.ts")).toBeInTheDocument();
  });

  it("renders tokens used for completed streams", () => {
    const execStateWithTokens = {
      ...mockExecState,
      completedStreams: [
        {
          id: "stream-1",
          type: "generation" as const,
          chunkTitle: "components.ts",
          status: "completed" as const,
          tokensUsed: 850,
        },
      ],
    };

    render(<PipelineExecutionCard execState={execStateWithTokens as any} />);

    expect(screen.getByText(/850tk/)).toBeInTheDocument();
  });

  it("does not render active streams section when empty", () => {
    render(<PipelineExecutionCard execState={mockExecState} />);
    expect(screen.queryByText("Active Streams")).not.toBeInTheDocument();
  });

  it("does not render completed streams section when empty", () => {
    render(<PipelineExecutionCard execState={mockExecState} />);
    expect(screen.queryByText(/Completed \(/)).not.toBeInTheDocument();
  });
});
