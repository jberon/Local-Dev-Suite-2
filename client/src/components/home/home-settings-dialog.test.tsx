import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { HomeSettingsDialog } from "./home-settings-dialog";

describe("HomeSettingsDialog", () => {
  const defaultProps: any = {
    open: true,
    onOpenChange: vi.fn(),
    settings: {
      endpoint: "http://127.0.0.1:1234/v1",
      model: "test-model",
      temperature: 0.7,
      useDualModels: false,
      plannerModel: "",
      plannerTemperature: 0.3,
      builderModel: "",
      builderTemperature: 0.5,
      webSearchEnabled: false,
      serperApiKey: "",
      productionMode: true,
    },
    setSettings: vi.fn(),
    checkConnection: vi.fn(),
    toast: vi.fn(),
  };

  it("renders dialog title", () => {
    render(<HomeSettingsDialog {...defaultProps} />);
    expect(screen.getByText("LM Studio Connection")).toBeInTheDocument();
  });

  it("renders dialog description", () => {
    render(<HomeSettingsDialog {...defaultProps} />);
    expect(screen.getByText("Configure your local LM Studio server connection.")).toBeInTheDocument();
  });

  it("shows endpoint input with current value", () => {
    render(<HomeSettingsDialog {...defaultProps} />);
    expect(screen.getByTestId("input-home-endpoint")).toHaveValue("http://127.0.0.1:1234/v1");
  });

  it("shows model input", () => {
    render(<HomeSettingsDialog {...defaultProps} />);
    expect(screen.getByTestId("input-home-model")).toBeInTheDocument();
  });

  it("shows temperature value", () => {
    render(<HomeSettingsDialog {...defaultProps} />);
    expect(screen.getByTestId("text-temperature-value")).toHaveTextContent("0.7");
  });

  it("calls setSettings when endpoint changes", () => {
    render(<HomeSettingsDialog {...defaultProps} />);
    fireEvent.change(screen.getByTestId("input-home-endpoint"), { target: { value: "http://localhost:5000/v1" } });
    expect(defaultProps.setSettings).toHaveBeenCalled();
  });

  it("does not render when closed", () => {
    render(<HomeSettingsDialog {...defaultProps} open={false} />);
    expect(screen.queryByText("LM Studio Connection")).not.toBeInTheDocument();
  });
});
