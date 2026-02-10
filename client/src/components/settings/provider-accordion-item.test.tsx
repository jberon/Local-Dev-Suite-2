import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProviderAccordionItem } from "./provider-accordion-item";
import type { CloudProvider, CloudProviderConfig } from "@/components/cloud-llm-settings";
import {
  Accordion,
} from "@/components/ui/accordion";

describe("ProviderAccordionItem", () => {
  const mockConfig: CloudProviderConfig = {
    provider: "openai" as CloudProvider,
    apiKey: "test-key",
    enabled: false,
  };

  it("renders without crashing", () => {
    const mockOnUpdate = vi.fn();
    const mockOnTestConnection = vi.fn();
    const mockOnToggleShowApiKey = vi.fn();

    render(
      <Accordion type="single" collapsible>
        <ProviderAccordionItem
          provider="openai"
          config={mockConfig}
          testResult={null}
          testingProvider={null}
          showApiKey={false}
          onUpdate={mockOnUpdate}
          onTestConnection={mockOnTestConnection}
          onToggleShowApiKey={mockOnToggleShowApiKey}
        />
      </Accordion>
    );

    expect(screen.getByText(/OpenAI/i)).toBeInTheDocument();
  });

  it("displays provider name in trigger", () => {
    const mockOnUpdate = vi.fn();
    const mockOnTestConnection = vi.fn();
    const mockOnToggleShowApiKey = vi.fn();

    render(
      <Accordion type="single" collapsible>
        <ProviderAccordionItem
          provider="openai"
          config={mockConfig}
          testResult={null}
          testingProvider={null}
          showApiKey={false}
          onUpdate={mockOnUpdate}
          onTestConnection={mockOnTestConnection}
          onToggleShowApiKey={mockOnToggleShowApiKey}
        />
      </Accordion>
    );

    expect(screen.getByText("OpenAI")).toBeInTheDocument();
  });

  it("displays enabled switch", () => {
    const mockOnUpdate = vi.fn();
    const mockOnTestConnection = vi.fn();
    const mockOnToggleShowApiKey = vi.fn();

    render(
      <Accordion type="single" collapsible>
        <ProviderAccordionItem
          provider="openai"
          config={mockConfig}
          testResult={null}
          testingProvider={null}
          showApiKey={false}
          onUpdate={mockOnUpdate}
          onTestConnection={mockOnTestConnection}
          onToggleShowApiKey={mockOnToggleShowApiKey}
        />
      </Accordion>
    );

    expect(screen.getByTestId("switch-openai-enabled")).toBeInTheDocument();
  });

  it("displays provider description in accordion content", () => {
    const mockOnUpdate = vi.fn();
    const mockOnTestConnection = vi.fn();
    const mockOnToggleShowApiKey = vi.fn();

    render(
      <Accordion type="single" collapsible defaultValue="openai">
        <ProviderAccordionItem
          provider="openai"
          config={mockConfig}
          testResult={null}
          testingProvider={null}
          showApiKey={false}
          onUpdate={mockOnUpdate}
          onTestConnection={mockOnTestConnection}
          onToggleShowApiKey={mockOnToggleShowApiKey}
        />
      </Accordion>
    );

    expect(screen.getByText(/GPT-4o, GPT-4 Turbo/i)).toBeInTheDocument();
  });

  it("displays API key input field", () => {
    const mockOnUpdate = vi.fn();
    const mockOnTestConnection = vi.fn();
    const mockOnToggleShowApiKey = vi.fn();

    render(
      <Accordion type="single" collapsible defaultValue="openai">
        <ProviderAccordionItem
          provider="openai"
          config={mockConfig}
          testResult={null}
          testingProvider={null}
          showApiKey={false}
          onUpdate={mockOnUpdate}
          onTestConnection={mockOnTestConnection}
          onToggleShowApiKey={mockOnToggleShowApiKey}
        />
      </Accordion>
    );

    expect(screen.getByTestId("input-openai-api-key")).toBeInTheDocument();
  });

  it("displays toggle API key visibility button", () => {
    const mockOnUpdate = vi.fn();
    const mockOnTestConnection = vi.fn();
    const mockOnToggleShowApiKey = vi.fn();

    render(
      <Accordion type="single" collapsible defaultValue="openai">
        <ProviderAccordionItem
          provider="openai"
          config={mockConfig}
          testResult={null}
          testingProvider={null}
          showApiKey={false}
          onUpdate={mockOnUpdate}
          onTestConnection={mockOnTestConnection}
          onToggleShowApiKey={mockOnToggleShowApiKey}
        />
      </Accordion>
    );

    expect(screen.getByTestId("button-toggle-openai-key")).toBeInTheDocument();
  });
});
