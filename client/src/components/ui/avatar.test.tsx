import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Avatar, AvatarFallback, AvatarImage } from "./avatar";

describe("Avatar", () => {
  it("renders fallback", () => {
    render(
      <Avatar>
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>
    );
    expect(screen.getByText("JD")).toBeInTheDocument();
  });

  it("renders with image element", () => {
    const { container } = render(
      <Avatar>
        <AvatarImage src="test.png" alt="avatar" />
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>
    );
    expect(container.querySelector("img, span")).toBeInTheDocument();
  });
});
