import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { PublishSection } from "./publish-section";
import type { GitConnection, GitRepo } from "./types";
import { useToast } from "@/hooks/use-toast";

vi.mock("@/hooks/use-toast", () => ({
  useToast: vi.fn(() => ({
    toast: vi.fn(),
  })),
}));

describe("PublishSection", () => {
  const mockConnection: GitConnection = {
    provider: "github",
    token: "test-token",
    user: null,
    validated: true,
  };

  const mockRepo: GitRepo = {
    id: "1",
    name: "test-repo",
    fullName: "user/test-repo",
    url: "https://github.com/user/test-repo",
    private: false,
    defaultBranch: "main",
  };

  const mockProjects = [
    { id: "1", name: "Project 1" },
    { id: "2", name: "Project 2" },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders without crashing", () => {
    render(
      <PublishSection
        activeConnection={mockConnection}
        selectedRepo={mockRepo}
        projects={mockProjects}
      />
    );

    expect(screen.getByTestId("text-publish-label")).toBeInTheDocument();
  });

  it("displays publish section with repo name", () => {
    render(
      <PublishSection
        activeConnection={mockConnection}
        selectedRepo={mockRepo}
        projects={mockProjects}
      />
    );

    const repoNames = screen.getAllByText(/user\/test-repo/);
    expect(repoNames.length).toBeGreaterThan(0);
  });

  it("displays project select dropdown", () => {
    render(
      <PublishSection
        activeConnection={mockConnection}
        selectedRepo={mockRepo}
        projects={mockProjects}
      />
    );

    expect(screen.getByTestId("select-project")).toBeInTheDocument();
  });

  it("displays label for project selection", () => {
    render(
      <PublishSection
        activeConnection={mockConnection}
        selectedRepo={mockRepo}
        projects={mockProjects}
      />
    );

    const projectLabels = screen.getAllByText(/Project/i);
    expect(projectLabels.length).toBeGreaterThan(0);
  });

  it("renders without error with valid props", () => {
    render(
      <PublishSection
        activeConnection={mockConnection}
        selectedRepo={mockRepo}
        projects={mockProjects}
      />
    );

    expect(screen.getByTestId("text-publish-label")).toBeInTheDocument();
  });
});
