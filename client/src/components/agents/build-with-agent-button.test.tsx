import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { BuildWithAgentButton } from "./build-with-agent-button";

vi.mock("@tanstack/react-query", () => ({
  useQuery: vi.fn().mockReturnValue({ data: undefined }),
}));

vi.mock("@/lib/queryClient", () => ({
  apiRequest: vi.fn(),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

describe("BuildWithAgentButton", () => {
  it("renders button with agent text", () => {
    render(<BuildWithAgentButton projectId="p1" projectName="Test" />);
    expect(screen.getByTestId("button-build-agent-p1")).toBeInTheDocument();
    expect(screen.getByText("Build with Agent")).toBeInTheDocument();
  });

  it("renders with custom variant", () => {
    render(<BuildWithAgentButton projectId="p1" projectName="Test" variant="ghost" size="sm" />);
    expect(screen.getByTestId("button-build-agent-p1")).toBeInTheDocument();
  });
});
