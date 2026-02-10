import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MobileSheetPanels } from "./mobile-sheet-panels";

vi.mock("@/components/file-explorer", () => ({
  FileExplorer: () => <div data-testid="file-explorer" />,
}));

vi.mock("@/components/database-panel", () => ({
  DatabasePanel: () => <div data-testid="database-panel" />,
}));

vi.mock("@/components/ai-insights-panel", () => ({
  AIInsightsPanel: () => <div data-testid="ai-insights" />,
}));

vi.mock("@/components/self-testing-panel", () => ({
  SelfTestingPanel: () => <div data-testid="self-testing" />,
}));

vi.mock("@/components/smart-model-settings", () => ({
  SmartModelSettings: () => <div data-testid="smart-model" />,
}));

vi.mock("@/components/parallel-execution-panel", () => ({
  ParallelExecutionPanel: () => <div data-testid="parallel-execution" />,
}));

vi.mock("@/components/intelligence-dashboard-panel", () => ({
  IntelligenceDashboardPanel: () => <div data-testid="intelligence-dashboard" />,
}));

vi.mock("@/components/image-import-dialog", () => ({
  ImageImportDialog: () => <div data-testid="image-import" />,
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

describe("MobileSheetPanels", () => {
  const defaultProps = {
    activeProject: undefined,
    activeProjectId: "proj-1",
    isGenerating: false,
    isPlanning: false,
    streamingCode: "",
    showFileExplorer: false,
    showDatabasePanel: false,
    showAIInsights: false,
    showSelfTesting: false,
    showSmartModel: false,
    showParallelExecution: false,
    showIntelligenceDashboard: false,
    showImageImport: false,
    setPanel: vi.fn(),
    selectedFile: null,
    setSelectedFile: vi.fn(),
  };

  it("renders without crashing", () => {
    const { container } = render(<MobileSheetPanels {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it("shows file explorer sheet when open", () => {
    render(<MobileSheetPanels {...defaultProps} showFileExplorer={true} />);
    expect(screen.getByText("Files")).toBeInTheDocument();
  });

  it("shows no files message when no generated files", () => {
    render(<MobileSheetPanels {...defaultProps} showFileExplorer={true} />);
    expect(screen.getByText("No files generated yet")).toBeInTheDocument();
  });

  it("shows database explorer sheet when open", () => {
    render(<MobileSheetPanels {...defaultProps} showDatabasePanel={true} />);
    expect(screen.getByText("Database Explorer")).toBeInTheDocument();
  });
});
