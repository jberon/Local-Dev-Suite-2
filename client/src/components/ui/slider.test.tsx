import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Slider } from "./slider";

describe("Slider", () => {
  it("renders without crashing", () => {
    render(<Slider defaultValue={[50]} max={100} step={1} />);
    expect(screen.getByRole("slider")).toBeInTheDocument();
  });

  it("renders with value", () => {
    render(<Slider defaultValue={[25]} max={100} />);
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "25");
  });
});
