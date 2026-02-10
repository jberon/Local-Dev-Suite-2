import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { RefactorDialog } from "./refactor-dialog";

vi.mock("@/lib/queryClient", () => ({
  apiRequest: vi.fn(),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

describe("RefactorDialog", () => {
  const projects = [
    { id: "p1", name: "Project A", createdAt: Date.now(), updatedAt: Date.now(), messageCount: 0, fileCount: 5, hasCode: true },
    { id: "p2", name: "Project B", createdAt: Date.now(), updatedAt: Date.now(), messageCount: 0, fileCount: 3, hasCode: true },
  ];

  it("renders dialog with title when open", () => {
    render(<RefactorDialog open={true} onOpenChange={vi.fn()} projects={projects} />);
    expect(screen.getByTestId("text-refactor-title")).toBeInTheDocument();
  });

  it("shows project list with checkboxes", () => {
    render(<RefactorDialog open={true} onOpenChange={vi.fn()} projects={projects} />);
    expect(screen.getByTestId("refactor-project-p1")).toBeInTheDocument();
    expect(screen.getByTestId("refactor-project-p2")).toBeInTheDocument();
  });

  it("does not render when closed", () => {
    const { container } = render(<RefactorDialog open={false} onOpenChange={vi.fn()} projects={projects} />);
    expect(container.querySelector('[role="dialog"]')).not.toBeInTheDocument();
  });
});
