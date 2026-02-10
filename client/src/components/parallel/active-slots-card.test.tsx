import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ActiveSlotsCard } from "./active-slots-card";

describe("ActiveSlotsCard", () => {
  it("renders card header", () => {
    render(<ActiveSlotsCard busySlots={[]} />);
    expect(screen.getByText("Active Slots")).toBeInTheDocument();
  });

  it("renders active slot with model and task", () => {
    const busySlots = [
      {
        id: "slot-1",
        model: "qwen2.5-coder-14b",
        endpoint: "http://localhost:1234",
        role: "builder" as const,
        busy: true,
        currentTask: "Generating component",
        completedTasks: 0,
        totalTokensUsed: 0,
        avgLatencyMs: 0,
        lastUsedAt: Date.now(),
      },
    ];

    render(<ActiveSlotsCard busySlots={busySlots} />);

    expect(screen.getByTestId("slot-active-slot-1")).toBeInTheDocument();
    expect(screen.getByText(/qwen2.5-coder/)).toBeInTheDocument();
    expect(screen.getByText("Generating component")).toBeInTheDocument();
  });

  it("renders multiple active slots", () => {
    const busySlots = [
      {
        id: "slot-1",
        model: "ministral-8b-instruct-2410",
        endpoint: "http://localhost:1234",
        role: "planner" as const,
        busy: true,
        currentTask: "Planning architecture",
        completedTasks: 0,
        totalTokensUsed: 0,
        avgLatencyMs: 0,
        lastUsedAt: Date.now(),
      },
      {
        id: "slot-2",
        model: "qwen3-coder-30b-instruct",
        endpoint: "http://localhost:1234",
        role: "builder" as const,
        busy: true,
        currentTask: "Building features",
        completedTasks: 0,
        totalTokensUsed: 0,
        avgLatencyMs: 0,
        lastUsedAt: Date.now(),
      },
    ];

    render(<ActiveSlotsCard busySlots={busySlots} />);

    expect(screen.getByTestId("slot-active-slot-1")).toBeInTheDocument();
    expect(screen.getByTestId("slot-active-slot-2")).toBeInTheDocument();
  });

  it("renders role badge for each slot", () => {
    const busySlots = [
      {
        id: "slot-1",
        model: "test-model",
        endpoint: "http://localhost:1234",
        role: "reviewer" as const,
        busy: true,
        currentTask: "Reviewing code",
        completedTasks: 0,
        totalTokensUsed: 0,
        avgLatencyMs: 0,
        lastUsedAt: Date.now(),
      },
    ];

    render(<ActiveSlotsCard busySlots={busySlots} />);

    expect(screen.getByText("reviewer")).toBeInTheDocument();
  });

  it("renders empty state when no busy slots", () => {
    const { container } = render(<ActiveSlotsCard busySlots={[]} />);
    expect(screen.getByText("Active Slots")).toBeInTheDocument();
    expect(container.querySelector("[data-testid^='slot-active-']")).not.toBeInTheDocument();
  });

  it("truncates long model names", () => {
    const busySlots = [
      {
        id: "slot-1",
        model: "very-long-model-name-that-should-be-truncated-to-fit",
        endpoint: "http://localhost:1234",
        role: "builder" as const,
        busy: true,
        currentTask: "Working",
        completedTasks: 0,
        totalTokensUsed: 0,
        avgLatencyMs: 0,
        lastUsedAt: Date.now(),
      },
    ];

    render(<ActiveSlotsCard busySlots={busySlots} />);

    expect(screen.getByTestId("slot-active-slot-1")).toBeInTheDocument();
  });

  it("renders working indicator when no current task", () => {
    const busySlots = [
      {
        id: "slot-1",
        model: "test-model",
        endpoint: "http://localhost:1234",
        role: "builder" as const,
        busy: true,
        currentTask: "",
        completedTasks: 0,
        totalTokensUsed: 0,
        avgLatencyMs: 0,
        lastUsedAt: Date.now(),
      },
    ];

    render(<ActiveSlotsCard busySlots={busySlots} />);

    expect(screen.getByText("working...")).toBeInTheDocument();
  });
});
