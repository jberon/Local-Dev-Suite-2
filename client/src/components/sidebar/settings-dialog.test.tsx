import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { SettingsDialog } from "./settings-dialog";

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: null, isLoading: false, refetch: vi.fn() }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock("@/components/cloud-llm-settings", () => ({
  CloudLLMSettings: () => <div data-testid="cloud-settings" />,
  DEFAULT_CLOUD_LLM_SETTINGS: { provider: "none", model: "", apiKey: "" },
}));

describe("SettingsDialog", () => {
  const defaultProps: any = {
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
    onUpdateSettings: vi.fn(),
  };

  it("renders settings button", () => {
    render(<SettingsDialog {...defaultProps} />);
    expect(screen.getByTestId("button-settings")).toBeInTheDocument();
  });

  it("opens dialog when settings button is clicked", () => {
    render(<SettingsDialog {...defaultProps} />);
    fireEvent.click(screen.getByTestId("button-settings"));
    expect(screen.getByText("LM Studio Connection")).toBeInTheDocument();
  });

  it("shows endpoint input in dialog", () => {
    render(<SettingsDialog {...defaultProps} />);
    fireEvent.click(screen.getByTestId("button-settings"));
    expect(screen.getByTestId("input-endpoint")).toHaveValue("http://127.0.0.1:1234/v1");
  });

  it("shows dual model toggle", () => {
    render(<SettingsDialog {...defaultProps} />);
    fireEvent.click(screen.getByTestId("button-settings"));
    expect(screen.getByTestId("button-toggle-dual-models")).toBeInTheDocument();
  });

  it("shows model input when not connected", () => {
    render(<SettingsDialog {...defaultProps} />);
    fireEvent.click(screen.getByTestId("button-settings"));
    expect(screen.getByTestId("input-model")).toBeInTheDocument();
  });
});
