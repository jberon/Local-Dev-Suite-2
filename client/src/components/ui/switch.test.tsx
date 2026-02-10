import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Switch } from "./switch";

describe("Switch", () => {
  it("renders without crashing", () => {
    render(<Switch />);
    expect(screen.getByRole("switch")).toBeInTheDocument();
  });

  it("renders checked state", () => {
    render(<Switch checked />);
    expect(screen.getByRole("switch")).toHaveAttribute("data-state", "checked");
  });

  it("renders disabled state", () => {
    render(<Switch disabled />);
    expect(screen.getByRole("switch")).toBeDisabled();
  });
});
