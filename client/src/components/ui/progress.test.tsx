import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Progress } from "./progress";

describe("Progress", () => {
  it("renders without crashing", () => {
    render(<Progress value={50} />);
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("renders with custom className", () => {
    const { container } = render(<Progress value={75} className="custom" />);
    expect(container.firstChild).toHaveClass("custom");
  });
});
