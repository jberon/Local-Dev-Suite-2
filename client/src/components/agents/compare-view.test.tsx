import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { CompareView } from "./compare-view";

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

describe("CompareView", () => {
  const projects = [
    { id: "p1", name: "Project A", createdAt: Date.now(), updatedAt: Date.now(), messageCount: 0, fileCount: 0, hasCode: true },
    { id: "p2", name: "Project B", createdAt: Date.now(), updatedAt: Date.now(), messageCount: 0, fileCount: 0, hasCode: true },
  ];

  it("renders compare view with title", () => {
    render(<CompareView projects={projects} onClose={vi.fn()} />);
    expect(screen.getByTestId("compare-view")).toBeInTheDocument();
    expect(screen.getByTestId("text-compare-title")).toBeInTheDocument();
  });

  it("renders project selectors", () => {
    render(<CompareView projects={projects} onClose={vi.fn()} />);
    expect(screen.getByTestId("select-compare-left")).toBeInTheDocument();
    expect(screen.getByTestId("select-compare-right")).toBeInTheDocument();
  });

  it("renders close button", () => {
    render(<CompareView projects={projects} onClose={vi.fn()} />);
    expect(screen.getByTestId("button-close-compare-view")).toBeInTheDocument();
  });
});
