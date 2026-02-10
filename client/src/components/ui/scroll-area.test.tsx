import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ScrollArea, ScrollBar } from "./scroll-area";

describe("ScrollArea", () => {
  it("renders without crashing", () => {
    render(
      <ScrollArea>
        <div>Scrollable content</div>
      </ScrollArea>
    );
    expect(screen.getByText("Scrollable content")).toBeInTheDocument();
  });

  it("exports ScrollBar component", () => {
    expect(ScrollBar).toBeDefined();
  });

  it("renders with custom className", () => {
    const { container } = render(
      <ScrollArea className="h-48 w-full">
        <div>Content</div>
      </ScrollArea>
    );
    expect(container.firstChild).toHaveClass("h-48", "w-full");
  });
});
