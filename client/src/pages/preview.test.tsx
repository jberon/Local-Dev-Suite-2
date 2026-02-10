import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

const mockUseParams = vi.fn();
const mockUseQuery = vi.fn();

vi.mock("wouter", () => ({
  useParams: () => mockUseParams(),
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (opts: any) => mockUseQuery(opts),
  QueryClient: vi.fn(),
  QueryClientProvider: ({ children }: any) => children,
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock("@/components/ui/scroll-area", () => ({
  ScrollArea: ({ children }: any) => <div>{children}</div>,
}));

import Preview from "./preview";

describe("Preview Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseParams.mockReturnValue({ id: "test-123" });
  });

  it("shows loading state", () => {
    mockUseQuery.mockReturnValue({ data: undefined, isLoading: true, error: null });
    render(<Preview />);
    expect(screen.getByTestId("preview-loading")).toBeInTheDocument();
    expect(screen.getByText("Loading project...")).toBeInTheDocument();
  });

  it("shows error state when project not found", () => {
    mockUseQuery.mockReturnValue({ data: null, isLoading: false, error: new Error("Not found") });
    render(<Preview />);
    expect(screen.getByTestId("preview-error")).toBeInTheDocument();
    expect(screen.getByText("Project Not Found")).toBeInTheDocument();
  });

  it("shows empty state when no code generated", () => {
    mockUseQuery.mockReturnValue({
      data: { id: "1", name: "Test", generatedCode: null, generatedFiles: [] },
      isLoading: false,
      error: null,
    });
    render(<Preview />);
    expect(screen.getByTestId("preview-empty")).toBeInTheDocument();
    expect(screen.getByText("No Preview Available")).toBeInTheDocument();
  });

  it("renders single-file preview with iframe", () => {
    mockUseQuery.mockReturnValue({
      data: { id: "1", name: "Test Project", generatedCode: "console.log('hello')", generatedFiles: [] },
      isLoading: false,
      error: null,
    });
    render(<Preview />);
    expect(screen.getByTestId("preview-page")).toBeInTheDocument();
    expect(screen.getByTestId("text-project-name").textContent).toBe("Test Project");
    expect(screen.getByTestId("iframe-standalone-preview")).toBeInTheDocument();
  });

  it("renders multi-file project view", () => {
    mockUseQuery.mockReturnValue({
      data: {
        id: "1",
        name: "Multi Project",
        generatedCode: null,
        generatedFiles: [
          { path: "src/index.ts", content: "export default {}" },
          { path: "src/app.test.ts", content: "test('a', () => {})" },
          { path: "README.md", content: "# Readme" },
        ],
      },
      isLoading: false,
      error: null,
    });
    render(<Preview />);
    expect(screen.getByTestId("preview-page-multifile")).toBeInTheDocument();
    expect(screen.getByTestId("text-project-name").textContent).toBe("Multi Project");
    expect(screen.getByText("Source Files")).toBeInTheDocument();
    expect(screen.getByText("Tests")).toBeInTheDocument();
    expect(screen.getByText("Documentation")).toBeInTheDocument();
  });

  it("shows back to home button on error", () => {
    mockUseQuery.mockReturnValue({ data: null, isLoading: false, error: new Error("fail") });
    render(<Preview />);
    expect(screen.getByTestId("button-back-home")).toBeInTheDocument();
  });
});
