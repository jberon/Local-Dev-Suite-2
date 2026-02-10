import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ArchitectureTab } from "./architecture-tab";

describe("ArchitectureTab", () => {
  it("renders without crashing", () => {
    const { container } = render(<ArchitectureTab />);
    expect(container).toBeInTheDocument();
  });

  it("renders platform overview section", () => {
    render(<ArchitectureTab />);
    expect(screen.getByTestId("text-arch-overview")).toBeInTheDocument();
    expect(screen.getByText(/LocalForge is a systems-architecture-first/)).toBeInTheDocument();
  });

  it("renders architecture statistics", () => {
    render(<ArchitectureTab />);
    expect(screen.getByTestId("stat-backend-services")).toBeInTheDocument();
    expect(screen.getByTestId("stat-api-endpoints")).toBeInTheDocument();
    expect(screen.getByTestId("stat-intelligence-services")).toBeInTheDocument();
    expect(screen.getByTestId("stat-quality-passes")).toBeInTheDocument();
  });

  it("renders intelligence engine section", () => {
    render(<ArchitectureTab />);
    expect(screen.getByTestId("section-arch-intelligence")).toBeInTheDocument();
    expect(screen.getByText(/Intelligence Engine v2/)).toBeInTheDocument();
  });

  it("renders quality pipeline section", () => {
    render(<ArchitectureTab />);
    expect(screen.getByTestId("section-arch-quality")).toBeInTheDocument();
    expect(screen.getByText(/Code Quality Pipeline/)).toBeInTheDocument();
  });

  it("renders closed-loop systems section", () => {
    render(<ArchitectureTab />);
    expect(screen.getByTestId("section-arch-closed-loop")).toBeInTheDocument();
  });

  it("renders agents section", () => {
    render(<ArchitectureTab />);
    expect(screen.getByTestId("section-arch-agents")).toBeInTheDocument();
  });

  it("renders parallel execution section", () => {
    render(<ArchitectureTab />);
    expect(screen.getByTestId("section-arch-parallel")).toBeInTheDocument();
  });

  it("renders context management section", () => {
    render(<ArchitectureTab />);
    expect(screen.getByTestId("section-arch-context")).toBeInTheDocument();
  });

  it("renders model routing section", () => {
    render(<ArchitectureTab />);
    expect(screen.getByTestId("section-arch-routing")).toBeInTheDocument();
  });

  it("renders optimization section", () => {
    render(<ArchitectureTab />);
    expect(screen.getByTestId("section-arch-optimization")).toBeInTheDocument();
  });

  it("renders refinement section", () => {
    render(<ArchitectureTab />);
    expect(screen.getByTestId("section-arch-refinement")).toBeInTheDocument();
  });

  it("renders project intelligence section", () => {
    render(<ArchitectureTab />);
    expect(screen.getByTestId("section-arch-project-intel")).toBeInTheDocument();
  });

  it("renders infrastructure section", () => {
    render(<ArchitectureTab />);
    expect(screen.getByTestId("section-arch-infrastructure")).toBeInTheDocument();
  });

  it("renders tech stack section", () => {
    render(<ArchitectureTab />);
    expect(screen.getByTestId("section-arch-tech-stack")).toBeInTheDocument();
    expect(screen.getByText(/Tech Stack/)).toBeInTheDocument();
  });

  it("renders tech stack items", () => {
    render(<ArchitectureTab />);
    expect(screen.getByText("React 18")).toBeInTheDocument();
    expect(screen.getByText("TypeScript")).toBeInTheDocument();
    expect(screen.getByText("Express.js")).toBeInTheDocument();
    expect(screen.getByText("PostgreSQL")).toBeInTheDocument();
  });
});
