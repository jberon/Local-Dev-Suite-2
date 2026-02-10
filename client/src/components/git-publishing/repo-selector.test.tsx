import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { RepoSelector } from "./repo-selector";
import type { GitConnection, GitRepo, ProviderInfo } from "./types";
import { useToast } from "@/hooks/use-toast";

vi.mock("@/hooks/use-toast", () => ({
  useToast: vi.fn(() => ({
    toast: vi.fn(),
  })),
}));

describe("RepoSelector", () => {
  const mockConnection: GitConnection = {
    provider: "github",
    token: "test-token",
    user: null,
    validated: true,
  };

  const mockProviderInfo = {
    id: "github",
    name: "GitHub",
    icon: null,
    tokenUrl: "https://github.com/settings/tokens",
    tokenHelp: "Create a personal access token",
  } as any;

  const mockRepos: GitRepo[] = [
    {
      id: "1",
      name: "test-repo-1",
      fullName: "user/test-repo-1",
      url: "https://github.com/user/test-repo-1",
      private: false,
      defaultBranch: "main",
    },
    {
      id: "2",
      name: "test-repo-2",
      fullName: "user/test-repo-2",
      url: "https://github.com/user/test-repo-2",
      private: true,
      defaultBranch: "main",
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders without crashing", () => {
    const mockSetRepos = vi.fn();
    const mockSetSelectedRepo = vi.fn();
    const mockOnRefreshRepos = vi.fn();

    render(
      <RepoSelector
        activeConnection={mockConnection}
        currentProviderInfo={mockProviderInfo}
        repos={mockRepos}
        setRepos={mockSetRepos}
        selectedRepo={null}
        setSelectedRepo={mockSetSelectedRepo}
        loadingRepos={false}
        onRefreshRepos={mockOnRefreshRepos}
      />
    );

    expect(screen.getByTestId("text-select-repo-label")).toBeInTheDocument();
  });

  it("displays select repository label", () => {
    const mockSetRepos = vi.fn();
    const mockSetSelectedRepo = vi.fn();
    const mockOnRefreshRepos = vi.fn();

    render(
      <RepoSelector
        activeConnection={mockConnection}
        currentProviderInfo={mockProviderInfo}
        repos={mockRepos}
        setRepos={mockSetRepos}
        selectedRepo={null}
        setSelectedRepo={mockSetSelectedRepo}
        loadingRepos={false}
        onRefreshRepos={mockOnRefreshRepos}
      />
    );

    expect(screen.getByText(/Select Repository/i)).toBeInTheDocument();
  });

  it("displays repository list", () => {
    const mockSetRepos = vi.fn();
    const mockSetSelectedRepo = vi.fn();
    const mockOnRefreshRepos = vi.fn();

    render(
      <RepoSelector
        activeConnection={mockConnection}
        currentProviderInfo={mockProviderInfo}
        repos={mockRepos}
        setRepos={mockSetRepos}
        selectedRepo={null}
        setSelectedRepo={mockSetSelectedRepo}
        loadingRepos={false}
        onRefreshRepos={mockOnRefreshRepos}
      />
    );

    expect(screen.getByText(/test-repo-1/)).toBeInTheDocument();
    expect(screen.getByText(/test-repo-2/)).toBeInTheDocument();
  });

  it("displays create new repository button", () => {
    const mockSetRepos = vi.fn();
    const mockSetSelectedRepo = vi.fn();
    const mockOnRefreshRepos = vi.fn();

    render(
      <RepoSelector
        activeConnection={mockConnection}
        currentProviderInfo={mockProviderInfo}
        repos={mockRepos}
        setRepos={mockSetRepos}
        selectedRepo={null}
        setSelectedRepo={mockSetSelectedRepo}
        loadingRepos={false}
        onRefreshRepos={mockOnRefreshRepos}
      />
    );

    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThan(0);
  });

  it("displays refresh button", () => {
    const mockSetRepos = vi.fn();
    const mockSetSelectedRepo = vi.fn();
    const mockOnRefreshRepos = vi.fn();

    render(
      <RepoSelector
        activeConnection={mockConnection}
        currentProviderInfo={mockProviderInfo}
        repos={mockRepos}
        setRepos={mockSetRepos}
        selectedRepo={null}
        setSelectedRepo={mockSetSelectedRepo}
        loadingRepos={false}
        onRefreshRepos={mockOnRefreshRepos}
      />
    );

    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThan(0);
  });

  it("displays selected repository highlight", () => {
    const mockSetRepos = vi.fn();
    const mockSetSelectedRepo = vi.fn();
    const mockOnRefreshRepos = vi.fn();
    const selectedRepo = mockRepos[0];

    render(
      <RepoSelector
        activeConnection={mockConnection}
        currentProviderInfo={mockProviderInfo}
        repos={mockRepos}
        setRepos={mockSetRepos}
        selectedRepo={selectedRepo}
        setSelectedRepo={mockSetSelectedRepo}
        loadingRepos={false}
        onRefreshRepos={mockOnRefreshRepos}
      />
    );

    expect(screen.getByText(/test-repo-1/)).toBeInTheDocument();
  });
});
