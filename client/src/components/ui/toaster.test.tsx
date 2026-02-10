import { render } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Toaster } from "./toaster";

describe("Toaster", () => {
  it("exports Toaster component", async () => {
    const module = await import("./toaster");
    expect(module.Toaster).toBeDefined();
  });

  it("renders without crashing", () => {
    const { container } = render(<Toaster />);
    expect(container).toBeInTheDocument();
  });
});
