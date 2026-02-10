import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { PreferencesTabContent } from "./preferences-tab-content";
import type { CloudProvider, CloudLLMSettings } from "@/components/cloud-llm-settings";

describe("PreferencesTabContent", () => {
  const mockSettings: CloudLLMSettings = {
    useCloud: true,
    primaryProvider: "openai" as CloudProvider,
    providers: {} as any,
  };

  it("renders without crashing", () => {
    const mockOnPrimaryProviderChange = vi.fn();

    render(
      <PreferencesTabContent
        localSettings={mockSettings}
        enabledProviders={["openai"]}
        onPrimaryProviderChange={mockOnPrimaryProviderChange}
      />
    );

    expect(screen.getAllByText(/Primary Provider/i).length).toBeGreaterThan(0);
  });

  it("displays primary provider select when providers enabled", () => {
    const mockOnPrimaryProviderChange = vi.fn();

    render(
      <PreferencesTabContent
        localSettings={mockSettings}
        enabledProviders={["openai", "anthropic"]}
        onPrimaryProviderChange={mockOnPrimaryProviderChange}
      />
    );

    expect(screen.getByTestId("select-primary-provider")).toBeInTheDocument();
  });

  it("displays message when no providers enabled", () => {
    const mockOnPrimaryProviderChange = vi.fn();

    render(
      <PreferencesTabContent
        localSettings={mockSettings}
        enabledProviders={[]}
        onPrimaryProviderChange={mockOnPrimaryProviderChange}
      />
    );

    expect(
      screen.getByText(/Enable at least one provider with an API key/i)
    ).toBeInTheDocument();
  });

  it("displays fallback configuration section", () => {
    const mockOnPrimaryProviderChange = vi.fn();

    render(
      <PreferencesTabContent
        localSettings={mockSettings}
        enabledProviders={["openai"]}
        onPrimaryProviderChange={mockOnPrimaryProviderChange}
      />
    );

    expect(screen.getByText(/Fallback Configuration/i)).toBeInTheDocument();
  });

  it("displays fallback order when multiple providers enabled", () => {
    const mockOnPrimaryProviderChange = vi.fn();

    render(
      <PreferencesTabContent
        localSettings={mockSettings}
        enabledProviders={["openai", "anthropic"]}
        onPrimaryProviderChange={mockOnPrimaryProviderChange}
      />
    );

    expect(screen.getByText(/Fallback order:/i)).toBeInTheDocument();
  });

  it("displays primary provider heading", () => {
    const mockOnPrimaryProviderChange = vi.fn();

    render(
      <PreferencesTabContent
        localSettings={mockSettings}
        enabledProviders={["openai"]}
        onPrimaryProviderChange={mockOnPrimaryProviderChange}
      />
    );

    expect(screen.getByTestId("select-primary-provider")).toBeInTheDocument();
  });
});
