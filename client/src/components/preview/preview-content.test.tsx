import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PreviewContent } from "./preview-content";

vi.mock("./preview-iframe", () => ({
  PreviewIframe: (props: any) => {
    if (props.isGenerating) return <div data-testid="mock-generating">Generating</div>;
    if (props.code) return <div data-testid="mock-preview">Preview</div>;
    return null;
  },
}));

describe("PreviewContent", () => {
  const baseProps = {
    code: "",
    localCode: "",
    isGenerating: false,
    hasFullStackProject: false,
    iframeKey: 1,
    previewIframeRef: { current: null },
    previewDataUrl: "",
    isFullscreen: false,
    setIsFullscreen: vi.fn(),
    visualEditorEnabled: false,
    setVisualEditorEnabled: vi.fn(),
    setLocalCode: vi.fn(),
    setHasUnsavedChanges: vi.fn(),
    saveCode: vi.fn(),
    isCompiling: false,
    bundleErrors: [],
    bundledPreviewHtml: null,
    bundleWarnings: [],
    lastBundleTime: 0,
    rebundle: vi.fn(),
    safeGeneratedFiles: [],
    toast: vi.fn(),
    isHealing: false,
    healStatus: null,
    healCount: 0,
    healQualityScore: null,
    cancelHeal: vi.fn(),
    resetHealCount: vi.fn(),
    hasEnvVars: false,
    envResult: null,
    dismissEnv: vi.fn(),
  };

  it("renders without crashing", () => {
    const { container } = render(<PreviewContent {...baseProps} />);
    expect(container).toBeTruthy();
  });

  it("renders healing status when healing", () => {
    render(<PreviewContent {...baseProps} isHealing={true} healStatus="Fixing errors..." />);
    expect(screen.getByText("Fixing errors...")).toBeInTheDocument();
  });
});
