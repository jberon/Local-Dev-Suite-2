import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { PackageTab } from "./package-tab";
import { useToast } from "@/hooks/use-toast";
import type { GeneratedFile, BuildConfig } from "./types";

vi.mock("@/hooks/use-toast", () => ({
  useToast: vi.fn(() => ({
    toast: vi.fn(),
  })),
}));

vi.mock("@/lib/queryClient", () => ({
  apiRequest: vi.fn(),
}));

describe("PackageTab", () => {
  const mockGeneratedFiles: GeneratedFile[] = [
    { path: "index.tsx", content: "" },
    { path: "styles.css", content: "" },
  ];

  const mockBuildConfig: BuildConfig = {
    target: "node" as any,
    includeDocker: true,
    includeCICD: true,
    includeTests: true,
    includeEnvTemplate: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders without crashing", () => {
    const mockSetBuildConfig = vi.fn();

    render(
      <PackageTab
        projectId={1}
        safeName="my-project"
        fileCount={10}
        sizeKB={500}
        isFullStack={true}
        generatedFiles={mockGeneratedFiles}
        buildConfig={mockBuildConfig}
        setBuildConfig={mockSetBuildConfig}
      />
    );

    expect(screen.getByText(/Download Project Package/i)).toBeInTheDocument();
  });

  it("displays download project package heading", () => {
    const mockSetBuildConfig = vi.fn();

    render(
      <PackageTab
        projectId={1}
        safeName="my-project"
        fileCount={10}
        sizeKB={500}
        isFullStack={true}
        generatedFiles={mockGeneratedFiles}
        buildConfig={mockBuildConfig}
        setBuildConfig={mockSetBuildConfig}
      />
    );

    expect(screen.getByText(/Download Project Package/i)).toBeInTheDocument();
  });

  it("displays configuration description", () => {
    const mockSetBuildConfig = vi.fn();

    render(
      <PackageTab
        projectId={1}
        safeName="my-project"
        fileCount={10}
        sizeKB={500}
        isFullStack={true}
        generatedFiles={mockGeneratedFiles}
        buildConfig={mockBuildConfig}
        setBuildConfig={mockSetBuildConfig}
      />
    );

    expect(
      screen.getByText(/Get a ready-to-run ZIP file with all your generated code/i)
    ).toBeInTheDocument();
  });

  it("displays build configuration options", () => {
    const mockSetBuildConfig = vi.fn();

    render(
      <PackageTab
        projectId={1}
        safeName="my-project"
        fileCount={10}
        sizeKB={500}
        isFullStack={true}
        generatedFiles={mockGeneratedFiles}
        buildConfig={mockBuildConfig}
        setBuildConfig={mockSetBuildConfig}
      />
    );

    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes.length).toBeGreaterThan(0);
  });

  it("displays quick start section", () => {
    const mockSetBuildConfig = vi.fn();

    render(
      <PackageTab
        projectId={1}
        safeName="my-project"
        fileCount={10}
        sizeKB={500}
        isFullStack={false}
        generatedFiles={mockGeneratedFiles}
        buildConfig={mockBuildConfig}
        setBuildConfig={mockSetBuildConfig}
      />
    );

    expect(screen.getByText(/Quick Start/i)).toBeInTheDocument();
  });
});
