import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { GuideTab } from "./guide-tab";

describe("GuideTab", () => {
  it("renders without crashing", () => {
    const { container } = render(<GuideTab />);
    expect(container).toBeInTheDocument();
  });

  it("renders welcome section", () => {
    render(<GuideTab />);
    expect(screen.getByTestId("text-docs-welcome")).toBeInTheDocument();
    expect(screen.getByText(/Welcome to LocalForge/)).toBeInTheDocument();
  });

  it("renders key features in welcome section", () => {
    render(<GuideTab />);
    expect(screen.getByText(/Uses your local LLM via LM Studio/)).toBeInTheDocument();
    expect(screen.getByText(/Generates complete multi-file React/)).toBeInTheDocument();
  });

  it("renders getting started section", () => {
    render(<GuideTab />);
    expect(screen.getByTestId("text-docs-getting-started")).toBeInTheDocument();
    expect(screen.getByText(/Getting Started/)).toBeInTheDocument();
  });

  it("renders LM Studio link", () => {
    render(<GuideTab />);
    const link = screen.getByTestId("link-lmstudio") as HTMLAnchorElement;
    expect(link).toBeInTheDocument();
    expect(link.href).toContain("lmstudio.ai");
  });

  it("renders quick start info", () => {
    render(<GuideTab />);
    expect(screen.getByText(/Don't have LM Studio/)).toBeInTheDocument();
    expect(screen.getByText(/Test Mode/)).toBeInTheDocument();
  });

  it("renders plan and build modes section", () => {
    render(<GuideTab />);
    expect(screen.getByTestId("text-docs-plan-build")).toBeInTheDocument();
    expect(screen.getByText(/Plan & Build Modes/)).toBeInTheDocument();
  });

  it("renders plan mode description", () => {
    render(<GuideTab />);
    expect(screen.getByText(/Plan Mode/)).toBeInTheDocument();
    expect(screen.getByText(/The AI creates a structured task list/)).toBeInTheDocument();
  });

  it("renders dream team section", () => {
    render(<GuideTab />);
    expect(screen.getByTestId("text-docs-dual-model")).toBeInTheDocument();
    expect(screen.getByText(/AI Dream Team \(Dual Model\)/)).toBeInTheDocument();
  });

  it("renders planner model info", () => {
    render(<GuideTab />);
    expect(screen.getByText(/Planner \(Reasoning\)/)).toBeInTheDocument();
    expect(screen.getByText(/Ministral 3 14B Reasoning/)).toBeInTheDocument();
  });

  it("renders builder model info", () => {
    render(<GuideTab />);
    expect(screen.getByText(/Builder \(Coding\)/)).toBeInTheDocument();
    expect(screen.getAllByText(/Qwen3 Coder 30B/)[0]).toBeInTheDocument();
  });

  it("renders cloud providers section", () => {
    render(<GuideTab />);
    expect(screen.getByTestId("text-docs-cloud-providers")).toBeInTheDocument();
    expect(screen.getByText(/Cloud LLM Providers/)).toBeInTheDocument();
  });

  it("renders cloud provider options", () => {
    render(<GuideTab />);
    expect(screen.getByText("OpenAI")).toBeInTheDocument();
    expect(screen.getByText("Groq")).toBeInTheDocument();
    expect(screen.getByText("Together AI")).toBeInTheDocument();
  });

  it("renders auto-fix section", () => {
    render(<GuideTab />);
    expect(screen.getByTestId("text-docs-auto-fix")).toBeInTheDocument();
    expect(screen.getByText(/Closed-Loop Auto-Fix/)).toBeInTheDocument();
  });

  it("renders auto-fix stages", () => {
    render(<GuideTab />);
    expect(screen.getByText(/Stage 1: Prevention/)).toBeInTheDocument();
    expect(screen.getByText(/Stage 2: Multi-Pass Quality Pipeline/)).toBeInTheDocument();
    expect(screen.getByText(/Stage 3: Self-Healing/)).toBeInTheDocument();
  });

  it("renders features section", () => {
    render(<GuideTab />);
    expect(screen.getByTestId("text-docs-features")).toBeInTheDocument();
    expect(screen.getByText(/Key Features/)).toBeInTheDocument();
  });

  it("renders feature items", () => {
    render(<GuideTab />);
    expect(screen.getByText("Design Mode")).toBeInTheDocument();
    expect(screen.getByText("Live Preview")).toBeInTheDocument();
    expect(screen.getByText("Version Control")).toBeInTheDocument();
  });
});
