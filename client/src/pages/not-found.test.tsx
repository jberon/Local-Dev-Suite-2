import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import NotFound from "./not-found";

describe("NotFound Page", () => {
  it("renders without crashing", () => {
    render(<NotFound />);
    expect(screen.getByText("404 Page Not Found")).toBeInTheDocument();
  });

  it("shows helpful message about router", () => {
    render(<NotFound />);
    expect(screen.getByText("Did you forget to add the page to the router?")).toBeInTheDocument();
  });

  it("renders the alert icon", () => {
    const { container } = render(<NotFound />);
    const svg = container.querySelector("svg");
    expect(svg).toBeInTheDocument();
  });
});
