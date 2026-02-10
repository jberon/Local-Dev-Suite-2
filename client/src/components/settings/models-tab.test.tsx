import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ModelsTab } from "./models-tab";
import type { DualModelSettings } from "@shared/schema";

const mockToast = vi.fn();
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: mockToast }),
}));

describe("ModelsTab", () => {
  const mockDualModel: DualModelSettings = {
    mode: "auto",
    planner: {
      endpoint: "http://localhost:1234/v1",
      model: "llama2",
      temperature: 0.5,
    },
    builder: {
      endpoint: "http://localhost:1234/v1",
      model: "llama2",
      temperature: 0.7,
    },
  };

  it("renders without crashing", () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    expect(screen.getByTestId("section-models")).toBeInTheDocument();
  });

  it("displays planning model section", () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    expect(screen.getByText(/Planning Model/i)).toBeInTheDocument();
  });

  it("displays building model section", () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    expect(screen.getByText(/Building Model/i)).toBeInTheDocument();
  });

  it("displays planner endpoint input", () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    expect(screen.getByTestId("input-settings-planner-endpoint")).toBeInTheDocument();
  });

  it("displays planner model input", () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    expect(screen.getByTestId("input-settings-planner-model")).toBeInTheDocument();
  });

  it("displays planner temperature slider", () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    expect(screen.getByTestId("slider-settings-planner-temperature")).toBeInTheDocument();
  });

  it("displays builder endpoint input", () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    expect(screen.getByTestId("input-settings-builder-endpoint")).toBeInTheDocument();
  });

  it("displays builder model input", () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    expect(screen.getByTestId("input-settings-builder-model")).toBeInTheDocument();
  });

  it("displays builder temperature slider", () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    expect(screen.getByTestId("slider-settings-builder-temperature")).toBeInTheDocument();
  });

  it("displays save model settings button", () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    expect(screen.getByTestId("button-save-models")).toBeInTheDocument();
  });

  it("displays planner temperature value", () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    expect(screen.getByTestId("text-planner-temperature")).toBeInTheDocument();
  });

  it("displays builder temperature value", () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    expect(screen.getByTestId("text-builder-temperature")).toBeInTheDocument();
  });

  it("displays detect models button", () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    expect(screen.getByTestId("button-detect-models")).toBeInTheDocument();
  });

  it("shows error when detection fails with network error", async () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();
    const user = userEvent.setup();

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network failure")));

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    await user.click(screen.getByTestId("button-detect-models"));

    await waitFor(() => {
      expect(screen.getByTestId("text-detect-error")).toBeInTheDocument();
    });
    expect(screen.getByTestId("text-detect-error").textContent).toContain("Connection failed");
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Connection Error", variant: "destructive" })
    );

    vi.unstubAllGlobals();
  });

  it("shows error when detection fails with 429", async () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();
    const user = userEvent.setup();

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
    }));

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    await user.click(screen.getByTestId("button-detect-models"));

    await waitFor(() => {
      expect(screen.getByTestId("text-detect-error")).toBeInTheDocument();
    });
    expect(screen.getByTestId("text-detect-error").textContent).toContain("Rate limited");
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Rate Limited", variant: "destructive" })
    );

    vi.unstubAllGlobals();
  });

  it("shows error when detection fails with server error", async () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();
    const user = userEvent.setup();

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
    }));

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    await user.click(screen.getByTestId("button-detect-models"));

    await waitFor(() => {
      expect(screen.getByTestId("text-detect-error")).toBeInTheDocument();
    });
    expect(screen.getByTestId("text-detect-error").textContent).toContain("Detection failed (500)");
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Detection Failed", variant: "destructive" })
    );

    vi.unstubAllGlobals();
  });

  it("shows detection results when successful", async () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();
    const user = userEvent.setup();

    const mockResult = {
      loadedModels: ["qwen2.5-coder-32b", "deepseek-r1-14b"],
      matches: {
        plannerMatch: {
          model: { id: "deepseek-r1", name: "DeepSeek R1", role: "planner", parameterSize: "14B", memoryGB: 8 },
          loadedId: "deepseek-r1-14b",
          score: 0.95,
        },
        builderMatch: {
          model: { id: "qwen2.5-coder", name: "Qwen 2.5 Coder", role: "builder", parameterSize: "32B", memoryGB: 18 },
          loadedId: "qwen2.5-coder-32b",
          score: 0.9,
        },
        allMatches: [],
      },
      hardwareSummary: { totalMemoryGB: 36, chip: "Apple M4 Pro" },
    };

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockResult),
    }));

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    await user.click(screen.getByTestId("button-detect-models"));

    await waitFor(() => {
      expect(screen.getByTestId("badge-loaded-qwen2.5-coder-32b")).toBeInTheDocument();
    });
    expect(screen.getByTestId("badge-loaded-deepseek-r1-14b")).toBeInTheDocument();
    expect(screen.getByTestId("text-planner-match")).toHaveTextContent("DeepSeek R1");
    expect(screen.getByTestId("text-builder-match")).toHaveTextContent("Qwen 2.5 Coder");

    vi.unstubAllGlobals();
  });

  it("calls applyMatch correctly", async () => {
    const mockSetDualModel = vi.fn();
    const mockSaveModelSettings = vi.fn();
    const user = userEvent.setup();

    const mockResult = {
      loadedModels: ["deepseek-r1-14b"],
      matches: {
        plannerMatch: {
          model: { id: "deepseek-r1", name: "DeepSeek R1", role: "planner", parameterSize: "14B", memoryGB: 8 },
          loadedId: "deepseek-r1-14b",
          score: 0.95,
        },
        builderMatch: null,
        allMatches: [],
      },
      hardwareSummary: { totalMemoryGB: 36, chip: null },
    };

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockResult),
    }));

    render(
      <ModelsTab
        dualModel={mockDualModel}
        setDualModel={mockSetDualModel}
        saveModelSettings={mockSaveModelSettings}
      />
    );

    await user.click(screen.getByTestId("button-detect-models"));

    await waitFor(() => {
      expect(screen.getByTestId("button-apply-planner-match")).toBeInTheDocument();
    });

    await user.click(screen.getByTestId("button-apply-planner-match"));

    expect(mockSetDualModel).toHaveBeenCalledWith(expect.any(Function));
    const updater = mockSetDualModel.mock.calls[0][0];
    const result = updater(mockDualModel);
    expect(result.planner.model).toBe("deepseek-r1-14b");

    vi.unstubAllGlobals();
  });
});
