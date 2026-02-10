import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ResourceBar } from "./resource-bar";
import type { ResourceInfo } from "@shared/agent-types";

vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: any) => <>{children}</>,
  TooltipTrigger: ({ children }: any) => <>{children}</>,
  TooltipContent: ({ children }: any) => <span>{children}</span>,
}));

const makeResources = (overrides: Partial<ResourceInfo> = {}): ResourceInfo => ({
  totalMemoryGB: 16,
  freeMemoryGB: 8,
  cpuUsagePercent: 45,
  cpuCores: 8,
  maxConcurrentAgents: 4,
  currentConcurrentAgents: 2,
  queuedAgents: 0,
  modelSlots: { total: 4, available: 2, busy: 2 },
  platform: "linux",
  arch: "x64",
  ...overrides,
});

describe("ResourceBar", () => {
  it("renders all four resource cards", () => {
    render(<ResourceBar resources={makeResources()} />);
    expect(screen.getByTestId("resource-bar")).toBeInTheDocument();
    expect(screen.getByTestId("card-resource-agents")).toBeInTheDocument();
    expect(screen.getByTestId("card-resource-memory")).toBeInTheDocument();
    expect(screen.getByTestId("card-resource-cpu")).toBeInTheDocument();
    expect(screen.getByTestId("card-resource-model-slots")).toBeInTheDocument();
  });

  it("shows active agent count", () => {
    render(<ResourceBar resources={makeResources()} />);
    expect(screen.getByTestId("text-active-agents")).toHaveTextContent("2");
  });

  it("shows CPU usage", () => {
    render(<ResourceBar resources={makeResources({ cpuUsagePercent: 75 })} />);
    expect(screen.getByTestId("text-cpu-usage")).toHaveTextContent("75%");
  });

  it("shows queued agents when present", () => {
    render(<ResourceBar resources={makeResources({ queuedAgents: 3 })} />);
    expect(screen.getByText("+3 queued")).toBeInTheDocument();
  });
});
