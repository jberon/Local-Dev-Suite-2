import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ActivityBar } from "./activity-bar";
import { TooltipProvider } from "@/components/ui/tooltip";

vi.mock("@/components/theme-toggle", () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

const renderWithTooltip = (ui: React.ReactElement) =>
  render(<TooltipProvider>{ui}</TooltipProvider>);

describe("ActivityBar", () => {
  const defaultProps = {
    isFeatureVisible: () => true,
    showFileExplorer: false,
    showDatabasePanel: false,
    showBuildProgress: false,
    showSelfTesting: false,
    showFeatureManifest: false,
    showProjectDashboard: false,
    showAIInsights: false,
    showIntelligenceDashboard: false,
    showParallelExecution: false,
    showSmartModel: false,
    showImageImport: false,
    showHooksConfig: false,
    togglePanel: vi.fn(),
    setPanel: vi.fn(),
    setActiveProjectId: vi.fn(),
    llmConnected: true,
    testModeConnected: false,
    health: null,
    checkConnection: vi.fn(),
    isGenerating: false,
    isPlanning: false,
  };

  it("renders home button", () => {
    renderWithTooltip(<ActivityBar {...defaultProps} />);
    expect(screen.getByTestId("button-strip-home")).toBeInTheDocument();
  });

  it("renders file explorer button", () => {
    renderWithTooltip(<ActivityBar {...defaultProps} />);
    expect(screen.getByTestId("button-strip-files")).toBeInTheDocument();
  });

  it("calls setActiveProjectId when home is clicked", () => {
    renderWithTooltip(<ActivityBar {...defaultProps} />);
    fireEvent.click(screen.getByTestId("button-strip-home"));
    expect(defaultProps.setActiveProjectId).toHaveBeenCalledWith(null);
  });

  it("calls togglePanel when file explorer is clicked", () => {
    renderWithTooltip(<ActivityBar {...defaultProps} />);
    fireEvent.click(screen.getByTestId("button-strip-files"));
    expect(defaultProps.togglePanel).toHaveBeenCalledWith("showFileExplorer");
  });

  it("shows connected indicator when LLM is connected", () => {
    renderWithTooltip(<ActivityBar {...defaultProps} />);
    expect(screen.getByTestId("indicator-strip-connected")).toBeInTheDocument();
  });

  it("shows reconnect button when disconnected", () => {
    renderWithTooltip(<ActivityBar {...defaultProps} llmConnected={false} />);
    expect(screen.getByTestId("button-strip-reconnect")).toBeInTheDocument();
  });

  it("renders theme toggle", () => {
    renderWithTooltip(<ActivityBar {...defaultProps} />);
    expect(screen.getByTestId("theme-toggle")).toBeInTheDocument();
  });
});
