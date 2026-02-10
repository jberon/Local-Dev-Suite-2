import { render } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Calendar } from "./calendar";

describe("Calendar", () => {
  it("renders without crashing", () => {
    const { container } = render(<Calendar />);
    expect(container.querySelector(".rdp")).toBeInTheDocument();
  });

  it("renders with selected date", () => {
    const date = new Date(2025, 0, 15);
    const { container } = render(<Calendar selected={date} month={date} />);
    expect(container.querySelector(".rdp")).toBeInTheDocument();
  });
});
