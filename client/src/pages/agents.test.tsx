import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

const mockNavigate = vi.fn();
const mockUseQuery = vi.fn();

vi.mock("wouter", () => ({
  useLocation: () => ["/agents", mockNavigate],
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (opts: any) => mockUseQuery(opts),
  QueryClient: vi.fn(),
  QueryClientProvider: ({ children }: any) => children,
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button onClick={onClick} {...props}>{children}</button>
  ),
}));

vi.mock("@/components/agent-control-center", () => ({
  AgentControlCenter: (props: any) => (
    <div data-testid="agent-control-center">Agent Control Center</div>
  ),
}));

vi.mock("@/components/project-compare", () => ({
  ProjectCompare: (props: any) => (
    <div data-testid="project-compare">Project Compare</div>
  ),
}));

vi.mock("@/components/theme-toggle", () => ({
  ThemeToggle: () => <div data-testid="theme-toggle">Theme</div>,
}));

import AgentsPage from "./agents";

describe("AgentsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseQuery.mockReturnValue({ data: [{ id: "1", name: "Test" }] });
  });

  it("renders without crashing", () => {
    render(<AgentsPage />);
    expect(screen.getByTestId("page-agents")).toBeInTheDocument();
  });

  it("shows the AgentControlCenter component", () => {
    render(<AgentsPage />);
    expect(screen.getByTestId("agent-control-center")).toBeInTheDocument();
  });

  it("shows back to home button", () => {
    render(<AgentsPage />);
    expect(screen.getByTestId("button-back-home")).toBeInTheDocument();
  });

  it("navigates home when back button is clicked", () => {
    render(<AgentsPage />);
    screen.getByTestId("button-back-home").click();
    expect(mockNavigate).toHaveBeenCalledWith("/");
  });

  it("shows the theme toggle", () => {
    render(<AgentsPage />);
    expect(screen.getByTestId("theme-toggle")).toBeInTheDocument();
  });
});
