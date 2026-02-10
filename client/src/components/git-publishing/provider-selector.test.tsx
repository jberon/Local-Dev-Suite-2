import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProviderSelector } from "./provider-selector";
import type { GitConnection } from "./types";

describe("ProviderSelector", () => {
  const mockConnections: GitConnection[] = [];

  it("renders without crashing", () => {
    const mockOnSelectProvider = vi.fn();

    render(
      <ProviderSelector
        selectedProvider="github"
        onSelectProvider={mockOnSelectProvider}
        connections={mockConnections}
      />
    );

    expect(screen.getByTestId("text-provider-label")).toBeInTheDocument();
  });

  it("displays select provider label", () => {
    const mockOnSelectProvider = vi.fn();

    render(
      <ProviderSelector
        selectedProvider="github"
        onSelectProvider={mockOnSelectProvider}
        connections={mockConnections}
      />
    );

    expect(screen.getByText(/Select Provider/i)).toBeInTheDocument();
  });

  it("displays provider buttons", () => {
    const mockOnSelectProvider = vi.fn();

    render(
      <ProviderSelector
        selectedProvider="github"
        onSelectProvider={mockOnSelectProvider}
        connections={mockConnections}
      />
    );

    expect(screen.getByTestId("button-provider-github")).toBeInTheDocument();
  });

  it("displays multiple provider buttons", () => {
    const mockOnSelectProvider = vi.fn();

    render(
      <ProviderSelector
        selectedProvider="github"
        onSelectProvider={mockOnSelectProvider}
        connections={mockConnections}
      />
    );

    const providerButtons = screen.getAllByTestId(/button-provider-/);
    expect(providerButtons.length).toBeGreaterThan(0);
  });

  it("highlights selected provider", () => {
    const mockOnSelectProvider = vi.fn();

    render(
      <ProviderSelector
        selectedProvider="github"
        onSelectProvider={mockOnSelectProvider}
        connections={mockConnections}
      />
    );

    const githubButton = screen.getByTestId("button-provider-github");
    expect(githubButton).toHaveClass("border-primary");
  });

  it("displays connected badge for validated connection", () => {
    const mockOnSelectProvider = vi.fn();
    const connectedConnections: GitConnection[] = [
      {
        provider: "github",
        token: "test-token",
        user: null,
        validated: true,
      },
    ];

    const { container } = render(
      <ProviderSelector
        selectedProvider="github"
        onSelectProvider={mockOnSelectProvider}
        connections={connectedConnections}
      />
    );

    const badge = container.querySelector("[class*='bg-emerald']");
    expect(badge).toBeInTheDocument();
  });
});
