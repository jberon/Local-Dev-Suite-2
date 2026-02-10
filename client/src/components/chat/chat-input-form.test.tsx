import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ChatInputForm } from "./chat-input-form";

vi.mock("@/hooks/use-speech-recognition", () => ({
  useSpeechRecognition: () => ({
    isListening: false,
    isSupported: true,
    toggleListening: vi.fn(),
    error: null,
  }),
}));

vi.mock("@/hooks/use-file-attachments", () => ({
  useFileAttachments: () => ({
    attachments: [],
    error: null,
    isDragging: false,
    fileInputRef: { current: null },
    removeAttachment: vi.fn(),
    clearAttachments: vi.fn(),
    openFilePicker: vi.fn(),
    handleFileInputChange: vi.fn(),
    dragHandlers: {},
    acceptString: "*",
    hasAttachments: false,
  }),
}));

vi.mock("../attachment-preview", () => ({
  AttachmentPreview: () => <div data-testid="attachment-preview" />,
  DropZoneOverlay: () => null,
}));

vi.mock("../plan-build-mode-toggle", () => ({
  PlanBuildModeToggle: () => <div data-testid="plan-build-toggle" />,
  PlanModeInfo: () => null,
  DiscussModeInfo: () => null,
}));

vi.mock("../design-keyword-picker", () => ({
  DesignKeywordPicker: () => <div data-testid="design-keyword-picker" />,
}));

vi.mock("../integrations-panel", () => ({
  IntegrationsPanel: () => <div data-testid="integrations-panel" />,
  getEnabledIntegrationPrompt: () => "",
}));

describe("ChatInputForm", () => {
  const defaultProps = {
    isLoading: false,
    onSendMessage: vi.fn(),
    isMobile: false,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders desktop layout by default", () => {
    render(<ChatInputForm {...defaultProps} />);
    expect(screen.getByTestId("input-chat")).toBeInTheDocument();
    expect(screen.getByTestId("button-send")).toBeInTheDocument();
  });

  it("renders mobile layout when isMobile is true", () => {
    render(<ChatInputForm {...defaultProps} isMobile={true} />);
    expect(screen.getByTestId("mobile-chat-input")).toBeInTheDocument();
    expect(screen.getByTestId("input-chat")).toBeInTheDocument();
  });

  it("disables send button when input is empty", () => {
    render(<ChatInputForm {...defaultProps} />);
    expect(screen.getByTestId("button-send")).toBeDisabled();
  });

  it("enables send button when input has text", () => {
    render(<ChatInputForm {...defaultProps} />);
    fireEvent.change(screen.getByTestId("input-chat"), { target: { value: "Hello" } });
    expect(screen.getByTestId("button-send")).not.toBeDisabled();
  });

  it("calls onSendMessage on form submit", () => {
    render(<ChatInputForm {...defaultProps} />);
    fireEvent.change(screen.getByTestId("input-chat"), { target: { value: "Hello" } });
    fireEvent.click(screen.getByTestId("button-send"));
    expect(defaultProps.onSendMessage).toHaveBeenCalledWith("Hello", undefined, undefined);
  });

  it("clears input after sending", () => {
    render(<ChatInputForm {...defaultProps} />);
    const input = screen.getByTestId("input-chat");
    fireEvent.change(input, { target: { value: "Hello" } });
    fireEvent.click(screen.getByTestId("button-send"));
    expect(input).toHaveValue("");
  });

  it("shows queue warning when overloaded", () => {
    render(
      <ChatInputForm
        {...defaultProps}
        queueStatus={{ pending: 8, active: 2, isOverloaded: true, isFull: false, utilizationPercent: 80 }}
      />
    );
    expect(screen.getByTestId("text-queue-warning")).toBeInTheDocument();
  });

  it("disables input when loading", () => {
    render(<ChatInputForm {...defaultProps} isLoading={true} />);
    expect(screen.getByTestId("input-chat")).toBeDisabled();
  });
});
