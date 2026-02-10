import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { FreeformPrompt } from "./freeform-prompt";
import { useToast } from "@/hooks/use-toast";

vi.mock("@/hooks/use-toast", () => ({
  useToast: vi.fn(() => ({
    toast: vi.fn(),
  })),
}));

describe("FreeformPrompt", () => {
  it("renders without crashing", () => {
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <FreeformPrompt
        onGenerate={mockOnGenerate}
        isGenerating={false}
        llmConnected={false}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    expect(screen.getByTestId("form-freeform")).toBeInTheDocument();
  });

  it("displays textarea for prompt input", () => {
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <FreeformPrompt
        onGenerate={mockOnGenerate}
        isGenerating={false}
        llmConnected={false}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    expect(screen.getByTestId("textarea-freeform-prompt")).toBeInTheDocument();
  });

  it("displays placeholder text", () => {
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <FreeformPrompt
        onGenerate={mockOnGenerate}
        isGenerating={false}
        llmConnected={false}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    expect(
      screen.getByPlaceholderText(/Or describe your idea/i)
    ).toBeInTheDocument();
  });

  it("displays connection status message when not connected", () => {
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <FreeformPrompt
        onGenerate={mockOnGenerate}
        isGenerating={false}
        llmConnected={false}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    expect(screen.getByText(/Start LM Studio/i)).toBeInTheDocument();
  });

  it("disables textarea when generating", () => {
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <FreeformPrompt
        onGenerate={mockOnGenerate}
        isGenerating={true}
        llmConnected={true}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    expect(screen.getByTestId("textarea-freeform-prompt")).toBeDisabled();
  });

  it("displays connection check button when not connected", () => {
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <FreeformPrompt
        onGenerate={mockOnGenerate}
        isGenerating={false}
        llmConnected={false}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    expect(screen.getByText(/Check Connection/i)).toBeInTheDocument();
  });

  it("displays generate button when connected", () => {
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <FreeformPrompt
        onGenerate={mockOnGenerate}
        isGenerating={false}
        llmConnected={true}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    expect(screen.getByTestId("button-freeform-generate")).toBeInTheDocument();
  });

  it("accepts default prompt value", () => {
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <FreeformPrompt
        onGenerate={mockOnGenerate}
        isGenerating={false}
        llmConnected={true}
        onCheckConnection={mockOnCheckConnection}
        defaultPrompt="Create a todo app"
      />
    );

    expect(screen.getByDisplayValue(/Create a todo app/)).toBeInTheDocument();
  });

  it("displays loading state when generating", () => {
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <FreeformPrompt
        onGenerate={mockOnGenerate}
        isGenerating={true}
        llmConnected={true}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    const textarea = screen.getByTestId("textarea-freeform-prompt");
    expect(textarea).toBeDisabled();
  });
});
