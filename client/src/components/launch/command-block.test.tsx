import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CommandBlock } from "./command-block";

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

describe("CommandBlock", () => {
  beforeEach(() => {
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn(() => Promise.resolve()),
      },
    });
  });

  it("renders command text", () => {
    render(
      <CommandBlock
        command="npm install"
        description="Install dependencies"
      />
    );
    expect(screen.getByText("npm install")).toBeInTheDocument();
  });

  it("renders description", () => {
    render(
      <CommandBlock
        command="npm install"
        description="Install dependencies"
      />
    );
    expect(screen.getByText("Install dependencies")).toBeInTheDocument();
  });

  it("does not render description when not provided", () => {
    render(
      <CommandBlock
        command="npm start"
      />
    );
    expect(screen.queryByText(/description/i)).not.toBeInTheDocument();
  });

  it("renders copy button", () => {
    render(
      <CommandBlock
        command="docker run -d nginx"
        description="Start nginx"
      />
    );
    expect(screen.getByTestId("button-copy-docker")).toBeInTheDocument();
  });

  it("copies command to clipboard when button is clicked", async () => {
    const { container } = render(
      <CommandBlock
        command="git clone https://github.com/user/repo.git"
        description="Clone repository"
      />
    );

    const copyButton = screen.getByTestId("button-copy-git");
    fireEvent.click(copyButton);

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      "git clone https://github.com/user/repo.git"
    );
  });

  it("renders terminal icon", () => {
    const { container } = render(
      <CommandBlock
        command="ls -la"
        description="List files"
      />
    );
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("generates test id from command first word", () => {
    render(
      <CommandBlock
        command="yarn build"
        description="Build project"
      />
    );
    expect(screen.getByTestId("button-copy-yarn")).toBeInTheDocument();
  });

  it("has accessible button with icon inside", () => {
    render(
      <CommandBlock
        command="npm test"
        description="Run tests"
      />
    );
    const button = screen.getByTestId("button-copy-npm");
    expect(button).toBeInTheDocument();
    expect(button.querySelector("svg")).toBeInTheDocument();
  });
});
