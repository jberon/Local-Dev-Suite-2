import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ModelsTab } from "./models-tab";
import type { DualModelSettings } from "@shared/schema";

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
});
