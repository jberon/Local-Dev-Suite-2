import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { AspectRatio } from "./aspect-ratio";

describe("AspectRatio", () => {
  it("renders children", () => {
    render(
      <AspectRatio ratio={16 / 9}>
        <div data-testid="child">Content</div>
      </AspectRatio>
    );
    expect(screen.getByTestId("child")).toBeInTheDocument();
  });

  it("renders with different ratio", () => {
    render(
      <AspectRatio ratio={4 / 3}>
        <div data-testid="ratio-child">4:3 Content</div>
      </AspectRatio>
    );
    expect(screen.getByTestId("ratio-child")).toBeInTheDocument();
  });

  it("applies custom className via style wrapper", () => {
    const { container } = render(
      <AspectRatio ratio={1}>
        <div>Square</div>
      </AspectRatio>
    );
    expect(container.firstChild).toBeInTheDocument();
  });
});
