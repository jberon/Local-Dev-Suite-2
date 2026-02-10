import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { DockerTab } from "./docker-tab";
import { useToast } from "@/hooks/use-toast";

vi.mock("@/hooks/use-toast", () => ({
  useToast: vi.fn(() => ({
    toast: vi.fn(),
  })),
}));

describe("DockerTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders without crashing", () => {
    render(
      <DockerTab
        safeName="my-project"
        projectName="My Project"
        isFullStack={true}
      />
    );

    expect(screen.getByText(/Docker Configuration/i)).toBeInTheDocument();
  });

  it("displays docker configuration heading", () => {
    render(
      <DockerTab
        safeName="my-project"
        projectName="My Project"
        isFullStack={true}
      />
    );

    expect(screen.getByText(/Docker Configuration/i)).toBeInTheDocument();
  });

  it("displays Dockerfile in content", () => {
    render(
      <DockerTab
        safeName="my-project"
        projectName="My Project"
        isFullStack={false}
      />
    );

    expect(screen.getByText("Dockerfile")).toBeInTheDocument();
  });

  it("displays docker-compose for full stack", () => {
    render(
      <DockerTab
        safeName="my-project"
        projectName="My Project"
        isFullStack={true}
      />
    );

    expect(screen.getByText("docker-compose.yml")).toBeInTheDocument();
  });

  it("displays build and run commands heading", () => {
    render(
      <DockerTab
        safeName="my-project"
        projectName="My Project"
        isFullStack={true}
      />
    );

    expect(screen.getByText(/Build & Run Commands/i)).toBeInTheDocument();
  });

  it("displays additional files section", () => {
    render(
      <DockerTab
        safeName="my-project"
        projectName="My Project"
        isFullStack={true}
      />
    );

    expect(screen.getByText(/Additional Files/i)).toBeInTheDocument();
  });

  it("displays copy buttons for docker files", () => {
    render(
      <DockerTab
        safeName="my-project"
        projectName="My Project"
        isFullStack={false}
      />
    );

    const copyButtons = screen.getAllByTestId(/button-copy-/);
    expect(copyButtons.length).toBeGreaterThan(0);
  });
});
