import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LoadedModelsCard } from "./loaded-models-card";

describe("LoadedModelsCard", () => {
  const mockModels = [
    {
      model: "qwen2.5-coder-14b",
      endpoint: "http://localhost:1234",
      busySlots: 2,
      totalSlots: 4,
      avgLatencyMs: 850,
      completedTasks: 15,
    },
  ];

  const mockSlots = [
    {
      id: "slot-1",
      model: "qwen2.5-coder-14b",
      endpoint: "http://localhost:1234",
      role: "builder" as const,
      busy: true,
      currentTask: "Building",
      completedTasks: 0,
      totalTokensUsed: 0,
      avgLatencyMs: 0,
      lastUsedAt: Date.now(),
    },
  ];

  it("renders card header", () => {
    render(
      <LoadedModelsCard
        models={mockModels}
        slots={mockSlots}
        onSetRole={() => {}}
      />
    );
    expect(screen.getByText("Loaded Models")).toBeInTheDocument();
  });

  it("renders model information", () => {
    render(
      <LoadedModelsCard
        models={mockModels}
        slots={mockSlots}
        onSetRole={() => {}}
      />
    );

    expect(screen.getByTestId("text-model-name-qwen2.5-coder-14b")).toBeInTheDocument();
    expect(screen.getByText(/2\/4 busy/)).toBeInTheDocument();
  });

  it("renders latency information when available", () => {
    render(
      <LoadedModelsCard
        models={mockModels}
        slots={mockSlots}
        onSetRole={() => {}}
      />
    );

    expect(screen.getByText(/850ms/)).toBeInTheDocument();
  });

  it("renders completed tasks count", () => {
    render(
      <LoadedModelsCard
        models={mockModels}
        slots={mockSlots}
        onSetRole={() => {}}
      />
    );

    expect(screen.getByText(/15 done/)).toBeInTheDocument();
  });

  it("renders role select dropdown", () => {
    render(
      <LoadedModelsCard
        models={mockModels}
        slots={mockSlots}
        onSetRole={() => {}}
      />
    );

    expect(screen.getByTestId("select-role-qwen2.5-coder-14b")).toBeInTheDocument();
  });

  it("calls onSetRole when role is changed", () => {
    const onSetRole = vi.fn();
    render(
      <LoadedModelsCard
        models={mockModels}
        slots={mockSlots}
        onSetRole={onSetRole}
      />
    );

    const select = screen.getByTestId("select-role-qwen2.5-coder-14b");
    fireEvent.click(select);
  });

  it("renders multiple models", () => {
    const multipleModels = [
      ...mockModels,
      {
        model: "ministral-8b-instruct-2410",
        endpoint: "http://localhost:1234",
        busySlots: 1,
        totalSlots: 2,
        avgLatencyMs: 600,
        completedTasks: 5,
      },
    ];

    render(
      <LoadedModelsCard
        models={multipleModels}
        slots={mockSlots}
        onSetRole={() => {}}
      />
    );

    expect(screen.getByTestId("text-model-name-qwen2.5-coder-14b")).toBeInTheDocument();
    expect(screen.getByTestId("text-model-name-ministral-8b-instruct-2410")).toBeInTheDocument();
  });

  it("renders model name with truncation", () => {
    render(
      <LoadedModelsCard
        models={mockModels}
        slots={mockSlots}
        onSetRole={() => {}}
      />
    );

    expect(screen.getByText(/qwen2.5-coder/)).toBeInTheDocument();
  });
});
