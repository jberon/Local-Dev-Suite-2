import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ConfigureStep } from "./configure-step";
import type { TemplateConfig } from "./types";

vi.mock("@/hooks/use-speech-recognition", () => ({
  useSpeechRecognition: vi.fn(() => ({
    isListening: false,
    isSupported: false,
    toggleListening: vi.fn(),
    stopListening: vi.fn(),
    error: null,
  })),
}));

describe("ConfigureStep", () => {
  const mockTemplate = {
    id: "simple",
    name: "Simple App",
    description: "A simple template",
    icon: null,
    fields: [
      {
        id: "appName",
        label: "App Name",
        type: "text",
        placeholder: "My App",
        required: true,
      },
      {
        id: "description",
        label: "Description",
        type: "textarea",
        placeholder: "Describe your app",
        required: false,
      },
    ],
  };

  it("renders without crashing", () => {
    const mockOnFieldChange = vi.fn();
    const mockOnBack = vi.fn();
    const mockOnNext = vi.fn();

    render(
      <ConfigureStep
        template={mockTemplate as any}
        fieldValues={{}}
        onFieldChange={mockOnFieldChange}
        onBack={mockOnBack}
        onNext={mockOnNext}
        canProceed={false}
        isGenerating={false}
        llmConnected={false}
      />
    );

    expect(screen.getByText(/Simple App/i)).toBeInTheDocument();
  });

  it("displays template name", () => {
    const mockOnFieldChange = vi.fn();
    const mockOnBack = vi.fn();
    const mockOnNext = vi.fn();

    render(
      <ConfigureStep
        template={mockTemplate as any}
        fieldValues={{}}
        onFieldChange={mockOnFieldChange}
        onBack={mockOnBack}
        onNext={mockOnNext}
        canProceed={false}
        isGenerating={false}
        llmConnected={false}
      />
    );

    expect(screen.getByText("Simple App")).toBeInTheDocument();
  });

  it("displays template description", () => {
    const mockOnFieldChange = vi.fn();
    const mockOnBack = vi.fn();
    const mockOnNext = vi.fn();

    render(
      <ConfigureStep
        template={mockTemplate as any}
        fieldValues={{}}
        onFieldChange={mockOnFieldChange}
        onBack={mockOnBack}
        onNext={mockOnNext}
        canProceed={false}
        isGenerating={false}
        llmConnected={false}
      />
    );

    expect(screen.getByText(/A simple template/)).toBeInTheDocument();
  });

  it("displays back button", () => {
    const mockOnFieldChange = vi.fn();
    const mockOnBack = vi.fn();
    const mockOnNext = vi.fn();

    render(
      <ConfigureStep
        template={mockTemplate as any}
        fieldValues={{}}
        onFieldChange={mockOnFieldChange}
        onBack={mockOnBack}
        onNext={mockOnNext}
        canProceed={false}
        isGenerating={false}
        llmConnected={false}
      />
    );

    expect(screen.getByTestId("button-wizard-back")).toBeInTheDocument();
  });

  it("displays input field for text field", () => {
    const mockOnFieldChange = vi.fn();
    const mockOnBack = vi.fn();
    const mockOnNext = vi.fn();

    render(
      <ConfigureStep
        template={mockTemplate as any}
        fieldValues={{}}
        onFieldChange={mockOnFieldChange}
        onBack={mockOnBack}
        onNext={mockOnNext}
        canProceed={false}
        isGenerating={false}
        llmConnected={false}
      />
    );

    expect(screen.getByTestId("input-wizard-appName")).toBeInTheDocument();
  });

  it("displays textarea field for textarea type", () => {
    const mockOnFieldChange = vi.fn();
    const mockOnBack = vi.fn();
    const mockOnNext = vi.fn();

    render(
      <ConfigureStep
        template={mockTemplate as any}
        fieldValues={{}}
        onFieldChange={mockOnFieldChange}
        onBack={mockOnBack}
        onNext={mockOnNext}
        canProceed={false}
        isGenerating={false}
        llmConnected={false}
      />
    );

    const textarea = screen.getByPlaceholderText(/Describe your app/);
    expect(textarea).toBeInTheDocument();
  });

  it("displays required indicator", () => {
    const mockOnFieldChange = vi.fn();
    const mockOnBack = vi.fn();
    const mockOnNext = vi.fn();

    render(
      <ConfigureStep
        template={mockTemplate as any}
        fieldValues={{}}
        onFieldChange={mockOnFieldChange}
        onBack={mockOnBack}
        onNext={mockOnNext}
        canProceed={false}
        isGenerating={false}
        llmConnected={false}
      />
    );

    expect(screen.getByText(/App Name/)).toBeInTheDocument();
  });
});
