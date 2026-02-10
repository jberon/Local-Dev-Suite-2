import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PrivacyTab } from "./privacy-tab";

describe("PrivacyTab", () => {
  it("renders without crashing", () => {
    render(
      <PrivacyTab
        isConnected={true}
        useCloud={false}
        primaryProviderName="OpenAI"
      />
    );

    expect(screen.getByTestId("section-privacy")).toBeInTheDocument();
  });

  it("displays connection type section", () => {
    render(
      <PrivacyTab
        isConnected={true}
        useCloud={false}
        primaryProviderName="OpenAI"
      />
    );

    expect(screen.getByText(/Connection Type/i)).toBeInTheDocument();
  });

  it("displays connection type text when locally connected", () => {
    render(
      <PrivacyTab
        isConnected={true}
        useCloud={false}
        primaryProviderName="OpenAI"
      />
    );

    expect(screen.getByTestId("text-privacy-connection-type")).toBeInTheDocument();
  });

  it("displays data handling section", () => {
    render(
      <PrivacyTab
        isConnected={true}
        useCloud={false}
        primaryProviderName="OpenAI"
      />
    );

    expect(screen.getByText(/Data Handling/i)).toBeInTheDocument();
  });

  it("displays local first architecture info", () => {
    render(
      <PrivacyTab
        isConnected={true}
        useCloud={false}
        primaryProviderName="OpenAI"
      />
    );

    expect(screen.getByText(/Local-First Architecture/i)).toBeInTheDocument();
  });

  it("displays API key storage info", () => {
    render(
      <PrivacyTab
        isConnected={true}
        useCloud={false}
        primaryProviderName="OpenAI"
      />
    );

    expect(screen.getByText(/API Key Storage/i)).toBeInTheDocument();
  });

  it("displays cloud provider usage info", () => {
    render(
      <PrivacyTab
        isConnected={true}
        useCloud={false}
        primaryProviderName="OpenAI"
      />
    );

    expect(screen.getByText(/Cloud Provider Usage/i)).toBeInTheDocument();
  });

  it("displays when using cloud provider", () => {
    render(
      <PrivacyTab
        isConnected={null}
        useCloud={true}
        primaryProviderName="Anthropic"
      />
    );

    expect(screen.getByTestId("text-privacy-connection-type")).toBeInTheDocument();
  });

  it("displays when not connected", () => {
    render(
      <PrivacyTab
        isConnected={false}
        useCloud={false}
        primaryProviderName="OpenAI"
      />
    );

    expect(screen.getByTestId("text-privacy-connection-type")).toBeInTheDocument();
  });
});
