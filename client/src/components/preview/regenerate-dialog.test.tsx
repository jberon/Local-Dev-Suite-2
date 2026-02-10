import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { RegenerateDialog } from "./regenerate-dialog";

describe("RegenerateDialog", () => {
  const baseProps = {
    open: true,
    onOpenChange: vi.fn(),
    editedPrompt: "Build a todo app",
    setEditedPrompt: vi.fn(),
    onRegenerate: vi.fn(),
  };

  it("renders dialog with title", () => {
    render(<RegenerateDialog {...baseProps} />);
    expect(screen.getByText("Regenerate Project")).toBeInTheDocument();
  });

  it("shows the prompt in textarea", () => {
    render(<RegenerateDialog {...baseProps} />);
    expect(screen.getByTestId("input-regenerate-prompt")).toHaveValue("Build a todo app");
  });

  it("shows data model info when provided", () => {
    const dataModel = { entities: [{ name: "Task" }, { name: "User" }] } as any;
    render(<RegenerateDialog {...baseProps} dataModel={dataModel} />);
    expect(screen.getByText(/2 data entities: Task, User/)).toBeInTheDocument();
  });

  it("has cancel and regenerate buttons", () => {
    render(<RegenerateDialog {...baseProps} />);
    expect(screen.getByTestId("button-cancel-regenerate")).toBeInTheDocument();
    expect(screen.getByTestId("button-confirm-regenerate")).toBeInTheDocument();
  });
});
