import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { CodeEditorPane, getFileLanguage } from "./code-editor-pane";

vi.mock("@monaco-editor/react", () => ({
  default: (props: any) => <div data-testid="mock-monaco-editor">{props.value}</div>,
}));

vi.mock("../file-explorer", () => ({
  FileExplorer: (props: any) => <div data-testid="mock-file-explorer">{props.files.length} files</div>,
}));

describe("getFileLanguage", () => {
  it("returns correct language for known extensions", () => {
    expect(getFileLanguage("app.tsx")).toBe("typescript");
    expect(getFileLanguage("index.js")).toBe("javascript");
    expect(getFileLanguage("style.css")).toBe("css");
    expect(getFileLanguage("data.json")).toBe("json");
    expect(getFileLanguage("page.html")).toBe("html");
    expect(getFileLanguage("readme.md")).toBe("markdown");
  });

  it("returns plaintext for unknown extensions", () => {
    expect(getFileLanguage("file.xyz")).toBe("plaintext");
  });
});

describe("CodeEditorPane", () => {
  const baseProps = {
    generatedFiles: [{ path: "index.tsx", content: "const a = 1;", language: "typescript" }],
    selectedFile: null as any,
    handleSelectFile: vi.fn(),
    isGenerating: false,
    hasFileChanges: false,
    isFileSaving: false,
    handleSaveFile: vi.fn(),
    editingFileContent: null,
    handleFileContentChange: vi.fn(),
    fileEditorRef: { current: null },
  };

  it("renders empty state when no file selected", () => {
    render(<CodeEditorPane {...baseProps} />);
    expect(screen.getByText("Select a file to view and edit")).toBeInTheDocument();
  });

  it("renders editor when file is selected", () => {
    const file = { path: "index.tsx", content: "const a = 1;", language: "typescript" };
    render(<CodeEditorPane {...baseProps} selectedFile={file} />);
    expect(screen.getByText("index.tsx")).toBeInTheDocument();
    expect(screen.getByTestId("button-save-file")).toBeInTheDocument();
  });

  it("shows Modified badge when there are file changes", () => {
    const file = { path: "index.tsx", content: "const a = 1;", language: "typescript" };
    render(<CodeEditorPane {...baseProps} selectedFile={file} hasFileChanges={true} />);
    expect(screen.getByText("Modified")).toBeInTheDocument();
  });
});
