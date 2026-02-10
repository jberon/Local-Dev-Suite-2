import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MobileHomeScreen } from "./mobile-home-screen";

vi.mock("wouter", () => ({
  useLocation: () => ["/", vi.fn()],
}));

vi.mock("@/components/theme-toggle", () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

vi.mock("@/components/agent-control-center", () => ({
  AgentControlCenter: () => <div data-testid="agent-control-center" />,
}));

vi.mock("@/components/project-compare", () => ({
  ProjectCompare: () => <div data-testid="project-compare" />,
}));

describe("MobileHomeScreen", () => {
  const defaultProps = {
    projects: [],
    onCreateProject: vi.fn(),
    onSelectProject: vi.fn(),
    onGenerate: vi.fn(),
    isGenerating: false,
    isConnected: true,
    testModeActive: false,
    testModeConnected: false,
  };

  it("renders without crashing", () => {
    render(<MobileHomeScreen {...defaultProps} />);
    expect(screen.getByTestId("mobile-home-screen")).toBeInTheDocument();
  });

  it("renders new blank project button", () => {
    render(<MobileHomeScreen {...defaultProps} />);
    expect(screen.getByTestId("button-new-project-mobile")).toBeInTheDocument();
    expect(screen.getByText("New Blank Project")).toBeInTheDocument();
  });

  it("calls onCreateProject when new project button clicked", () => {
    render(<MobileHomeScreen {...defaultProps} />);
    fireEvent.click(screen.getByTestId("button-new-project-mobile"));
    expect(defaultProps.onCreateProject).toHaveBeenCalled();
  });

  it("renders prompt textarea", () => {
    render(<MobileHomeScreen {...defaultProps} />);
    expect(screen.getByTestId("textarea-home-prompt")).toBeInTheDocument();
  });

  it("shows no projects message when empty", () => {
    render(<MobileHomeScreen {...defaultProps} />);
    expect(screen.getByTestId("text-no-projects-mobile")).toBeInTheDocument();
  });

  it("shows welcome greeting when no projects", () => {
    render(<MobileHomeScreen {...defaultProps} />);
    expect(screen.getByTestId("text-greeting-mobile")).toHaveTextContent("Welcome to LocalForge");
  });

  it("shows connection status", () => {
    render(<MobileHomeScreen {...defaultProps} />);
    expect(screen.getByTestId("indicator-connection-status-mobile")).toBeInTheDocument();
  });
});
