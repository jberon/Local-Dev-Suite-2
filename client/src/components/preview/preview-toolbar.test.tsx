import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PreviewToolbar } from "./preview-toolbar";

describe("PreviewToolbar", () => {
  const baseProps = {
    activeTab: "preview" as const,
    setActiveTab: vi.fn(),
    hasFullStackProject: false,
    generatedFiles: [],
    devToolsExpanded: false,
    setDevToolsExpanded: vi.fn(),
    consoleLogs: [],
    isGenerating: false,
    isCompiling: false,
    bundleErrors: [],
    bundledPreviewHtml: null,
    safeGeneratedFiles: [],
    code: "",
    copied: false,
    isFullscreen: false,
    setIsFullscreen: vi.fn(),
    visualEditorEnabled: false,
    setVisualEditorEnabled: vi.fn(),
    handleRefresh: vi.fn(),
    setShowTestPreview: vi.fn(),
    localBuildStatus: "idle" as const,
    localBuildPort: null,
    handleLocalBuild: vi.fn(),
    handleStopLocalBuild: vi.fn(),
    showLocalBuildLogs: false,
    setShowLocalBuildLogs: vi.fn(),
    handleCopy: vi.fn(),
    canRegenerate: false,
    handleOpenRegenerate: vi.fn(),
    onDownload: vi.fn(),
    autoHealEnabled: false,
    setAutoHealEnabled: vi.fn(),
    isHealing: false,
    healCount: 0,
  };

  it("renders without crashing", () => {
    const { container } = render(<PreviewToolbar {...baseProps} />);
    expect(container).toBeTruthy();
  });

  it("renders preview tab trigger", () => {
    render(<PreviewToolbar {...baseProps} />);
    expect(screen.getByText("Preview")).toBeInTheDocument();
  });
});
