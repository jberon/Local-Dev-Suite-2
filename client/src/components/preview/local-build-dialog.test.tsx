import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { LocalBuildDialog } from "./local-build-dialog";

describe("LocalBuildDialog", () => {
  const baseProps = {
    open: true,
    onOpenChange: vi.fn(),
    localBuildStatus: "idle" as const,
    localBuildPort: null,
    localBuildLogs: [],
    localBuildPath: null,
    onStartBuild: vi.fn(),
    onStopBuild: vi.fn(),
  };

  it("renders dialog with title when open", () => {
    render(<LocalBuildDialog {...baseProps} />);
    expect(screen.getByText("Local Build")).toBeInTheDocument();
  });

  it("shows Start Build button when idle", () => {
    render(<LocalBuildDialog {...baseProps} />);
    expect(screen.getByText("Start Build")).toBeInTheDocument();
  });

  it("shows running badge when status is running", () => {
    render(<LocalBuildDialog {...baseProps} localBuildStatus="running" localBuildPort={3000} />);
    expect(screen.getByText(/Running on :3000/)).toBeInTheDocument();
    expect(screen.getByText("Stop")).toBeInTheDocument();
  });

  it("shows error badge when status is error", () => {
    render(<LocalBuildDialog {...baseProps} localBuildStatus="error" />);
    expect(screen.getByText("Error")).toBeInTheDocument();
  });

  it("displays build logs", () => {
    render(<LocalBuildDialog {...baseProps} localBuildLogs={["Building...", "Done"]} />);
    expect(screen.getByText((content) => content.includes("Building...") && content.includes("Done"))).toBeInTheDocument();
  });
});
