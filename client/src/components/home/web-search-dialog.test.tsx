import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { WebSearchDialog } from "./web-search-dialog";

describe("WebSearchDialog", () => {
  const defaultProps: any = {
    webSearchPermissionPending: {
      message: "This query would benefit from web search",
      needsApiKey: false,
      pendingContent: "test query",
    },
    setWebSearchPermissionPending: vi.fn(),
    settings: { endpoint: "", model: "", temperature: 0.7, useDualModels: false, plannerModel: "", plannerTemperature: 0.3, builderModel: "", builderTemperature: 0.5, webSearchEnabled: false, serperApiKey: "", productionMode: true },
    setSettings: vi.fn(),
    handleSendMessage: vi.fn(),
    toast: vi.fn(),
  };

  it("renders dialog when permission is pending", () => {
    render(<WebSearchDialog {...defaultProps} />);
    expect(screen.getByText("Enable Web Search?")).toBeInTheDocument();
  });

  it("shows the permission message", () => {
    render(<WebSearchDialog {...defaultProps} />);
    expect(screen.getByText("This query would benefit from web search")).toBeInTheDocument();
  });

  it("shows continue without button", () => {
    render(<WebSearchDialog {...defaultProps} />);
    expect(screen.getByTestId("button-skip-web-search")).toBeInTheDocument();
  });

  it("shows enable button", () => {
    render(<WebSearchDialog {...defaultProps} />);
    expect(screen.getByTestId("button-enable-web-search")).toBeInTheDocument();
  });

  it("calls toast when skipping web search", () => {
    render(<WebSearchDialog {...defaultProps} />);
    fireEvent.click(screen.getByTestId("button-skip-web-search"));
    expect(defaultProps.toast).toHaveBeenCalled();
  });

  it("does not render when no pending permission", () => {
    render(<WebSearchDialog {...defaultProps} webSearchPermissionPending={null} />);
    expect(screen.queryByText("Enable Web Search?")).not.toBeInTheDocument();
  });

  it("shows API key warning when needed", () => {
    render(
      <WebSearchDialog
        {...defaultProps}
        webSearchPermissionPending={{
          message: "Search needed",
          needsApiKey: true,
        }}
      />
    );
    expect(screen.getByText("API Key Required")).toBeInTheDocument();
  });
});
