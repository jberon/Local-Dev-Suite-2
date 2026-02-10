import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { AgentHistory } from "./agent-history";

vi.mock("@tanstack/react-query", () => ({
  useQuery: vi.fn().mockReturnValue({ data: [], isLoading: true }),
}));

vi.mock("@/lib/queryClient", () => ({
  apiRequest: vi.fn(),
  queryClient: { invalidateQueries: vi.fn() },
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

describe("AgentHistory", () => {
  const baseProps = {
    projectId: "p1",
    projectName: "Test Project",
    formatTimeAgo: (ts: number) => "1m ago",
    formatDuration: (ms: number) => "1m",
    formatModelName: (m: string | null) => m || "—",
  };

  it("renders loading state", () => {
    render(<AgentHistory {...baseProps} />);
    expect(screen.getByTestId("history-loading")).toBeInTheDocument();
  });

  it("renders empty state when no history", async () => {
    const { useQuery } = await import("@tanstack/react-query");
    (useQuery as any).mockReturnValue({ data: [], isLoading: false });
    render(<AgentHistory {...baseProps} />);
    expect(screen.getByTestId("history-empty")).toBeInTheDocument();
  });
});
