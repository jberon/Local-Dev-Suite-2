import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ToggleGroup, ToggleGroupItem } from "./toggle-group";

describe("ToggleGroup", () => {
  it("renders without crashing", () => {
    render(
      <ToggleGroup type="single">
        <ToggleGroupItem value="a">A</ToggleGroupItem>
        <ToggleGroupItem value="b">B</ToggleGroupItem>
        <ToggleGroupItem value="c">C</ToggleGroupItem>
      </ToggleGroup>
    );
    expect(screen.getByText("A")).toBeInTheDocument();
    expect(screen.getByText("B")).toBeInTheDocument();
    expect(screen.getByText("C")).toBeInTheDocument();
  });

  it("renders with group role", () => {
    render(
      <ToggleGroup type="single">
        <ToggleGroupItem value="x">X</ToggleGroupItem>
      </ToggleGroup>
    );
    expect(screen.getByRole("group")).toBeInTheDocument();
  });
});
