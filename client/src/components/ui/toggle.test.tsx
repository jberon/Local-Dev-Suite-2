import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Toggle } from "./toggle";

describe("Toggle", () => {
  it("renders without crashing", () => {
    render(<Toggle>Bold</Toggle>);
    expect(screen.getByRole("button", { name: "Bold" })).toBeInTheDocument();
  });

  it("renders with outline variant", () => {
    render(<Toggle variant="outline">Italic</Toggle>);
    expect(screen.getByRole("button", { name: "Italic" })).toBeInTheDocument();
  });

  it("renders pressed state", () => {
    render(<Toggle pressed>Active</Toggle>);
    expect(screen.getByRole("button", { name: "Active" })).toHaveAttribute("data-state", "on");
  });
});
