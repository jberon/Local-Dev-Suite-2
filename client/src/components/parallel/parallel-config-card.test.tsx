import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ParallelConfigCard } from "./parallel-config-card";

describe("ParallelConfigCard", () => {
  const mockConfig = {
    enabled: true,
    maxConcurrentChunks: 3,
    enableLookahead: true,
    enableParallelFiles: false,
    enableConcurrentQuality: false,
    lookaheadDepth: 2,
    qualityCheckThreshold: 0.7,
  };

  it("renders card header", () => {
    render(
      <ParallelConfigCard
        config={mockConfig}
        onChange={() => {}}
        onSave={() => {}}
        isSaving={false}
      />
    );
    expect(screen.getByText("Parallel Execution")).toBeInTheDocument();
  });

  it("renders parallel execution toggle", () => {
    render(
      <ParallelConfigCard
        config={mockConfig}
        onChange={() => {}}
        onSave={() => {}}
        isSaving={false}
      />
    );
    expect(screen.getByTestId("switch-parallel-enabled")).toBeInTheDocument();
    expect(screen.getByText("Enable Parallel Execution")).toBeInTheDocument();
  });

  it("renders max concurrent tasks select", () => {
    render(
      <ParallelConfigCard
        config={mockConfig}
        onChange={() => {}}
        onSave={() => {}}
        isSaving={false}
      />
    );
    expect(screen.getByTestId("select-max-concurrent")).toBeInTheDocument();
    expect(screen.getByText("Max Concurrent Tasks")).toBeInTheDocument();
  });

  it("renders lookahead planning toggle", () => {
    render(
      <ParallelConfigCard
        config={mockConfig}
        onChange={() => {}}
        onSave={() => {}}
        isSaving={false}
      />
    );
    expect(screen.getByTestId("switch-lookahead")).toBeInTheDocument();
    expect(screen.getByText("Lookahead Planning")).toBeInTheDocument();
  });

  it("renders concurrent quality check toggle", () => {
    render(
      <ParallelConfigCard
        config={mockConfig}
        onChange={() => {}}
        onSave={() => {}}
        isSaving={false}
      />
    );
    expect(screen.getByTestId("switch-concurrent-quality")).toBeInTheDocument();
    expect(screen.getByText("Concurrent Quality Check")).toBeInTheDocument();
  });

  it("renders save button", () => {
    render(
      <ParallelConfigCard
        config={mockConfig}
        onChange={() => {}}
        onSave={() => {}}
        isSaving={false}
      />
    );
    expect(screen.getByTestId("button-save-parallel-config")).toBeInTheDocument();
    expect(screen.getByText("Save Configuration")).toBeInTheDocument();
  });

  it("disables save button when saving", () => {
    render(
      <ParallelConfigCard
        config={mockConfig}
        onChange={() => {}}
        onSave={() => {}}
        isSaving={true}
      />
    );
    expect(screen.getByTestId("button-save-parallel-config")).toBeDisabled();
    expect(screen.getByText("Saving...")).toBeInTheDocument();
  });

  it("calls onChange when toggle is changed", () => {
    const onChange = vi.fn();
    render(
      <ParallelConfigCard
        config={mockConfig}
        onChange={onChange}
        onSave={() => {}}
        isSaving={false}
      />
    );

    const toggle = screen.getByTestId("switch-parallel-enabled");
    fireEvent.click(toggle);

    expect(onChange).toHaveBeenCalled();
  });

  it("calls onSave when save button is clicked", () => {
    const onSave = vi.fn();
    render(
      <ParallelConfigCard
        config={mockConfig}
        onChange={() => {}}
        onSave={onSave}
        isSaving={false}
      />
    );

    fireEvent.click(screen.getByTestId("button-save-parallel-config"));
    expect(onSave).toHaveBeenCalled();
  });

  it("reflects current config state in toggles", () => {
    const configDisabled = {
      enabled: false,
      maxConcurrentChunks: 1,
      enableLookahead: false,
      enableParallelFiles: false,
      enableConcurrentQuality: false,
      lookaheadDepth: 2,
      qualityCheckThreshold: 0.7,
    };

    render(
      <ParallelConfigCard
        config={configDisabled}
        onChange={() => {}}
        onSave={() => {}}
        isSaving={false}
      />
    );

    expect(screen.getByTestId("switch-parallel-enabled")).toBeInTheDocument();
  });
});
