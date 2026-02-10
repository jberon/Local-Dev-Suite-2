import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { CommandBlock, FilePreviewCard } from "./shared-components";
import { useToast } from "@/hooks/use-toast";

vi.mock("@/hooks/use-toast", () => ({
  useToast: vi.fn(() => ({
    toast: vi.fn(),
  })),
}));

describe("CommandBlock", () => {
  it("renders without crashing", () => {
    render(<CommandBlock command="npm install" />);

    expect(screen.getByText("npm install")).toBeInTheDocument();
  });

  it("displays command text", () => {
    render(<CommandBlock command="npm run dev" />);

    expect(screen.getByText("npm run dev")).toBeInTheDocument();
  });

  it("displays description when provided", () => {
    render(
      <CommandBlock
        command="npm install"
        description="Install dependencies"
      />
    );

    expect(screen.getByText("Install dependencies")).toBeInTheDocument();
  });

  it("displays copy button", () => {
    render(<CommandBlock command="npm install" />);

    expect(screen.getByTestId("button-copy-command")).toBeInTheDocument();
  });

  it("has icon for copy button", () => {
    const { container } = render(<CommandBlock command="npm install" />);

    const copyButton = screen.getByTestId("button-copy-command");
    const icon = copyButton.querySelector("svg");
    expect(icon).toBeInTheDocument();
  });
});

describe("FilePreviewCard", () => {
  it("renders without crashing", () => {
    const mockOnCopy = vi.fn();

    render(
      <FilePreviewCard
        title="Dockerfile"
        content="FROM node:18"
        onCopy={mockOnCopy}
      />
    );

    expect(screen.getByText("Dockerfile")).toBeInTheDocument();
  });

  it("displays file title", () => {
    const mockOnCopy = vi.fn();

    render(
      <FilePreviewCard
        title="package.json"
        content='{"name": "test"}'
        onCopy={mockOnCopy}
      />
    );

    expect(screen.getByText("package.json")).toBeInTheDocument();
  });

  it("displays file content", () => {
    const mockOnCopy = vi.fn();

    render(
      <FilePreviewCard
        title="config.js"
        content="export default {}"
        onCopy={mockOnCopy}
      />
    );

    expect(screen.getByText("export default {}")).toBeInTheDocument();
  });

  it("displays copy button", () => {
    const mockOnCopy = vi.fn();

    render(
      <FilePreviewCard
        title="Dockerfile"
        content="FROM node:18"
        onCopy={mockOnCopy}
      />
    );

    expect(
      screen.getByTestId("button-copy-Dockerfile")
    ).toBeInTheDocument();
  });

  it("displays content in scrollable area", () => {
    const mockOnCopy = vi.fn();

    render(
      <FilePreviewCard
        title="LargeFile.txt"
        content="This is a very long content that should be scrollable"
        onCopy={mockOnCopy}
      />
    );

    expect(screen.getByText(/This is a very long content/)).toBeInTheDocument();
  });
});
