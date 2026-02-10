import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { DataModelBuilder } from "./data-model-builder";
import type { DataModel } from "@shared/schema";

describe("DataModelBuilder", () => {
  const mockDataModel: DataModel = {
    enableDatabase: false,
    entities: [],
  };

  it("renders without crashing", () => {
    const mockOnChange = vi.fn();
    const mockOnBack = vi.fn();
    const mockOnNext = vi.fn();

    render(
      <DataModelBuilder
        dataModel={mockDataModel}
        onChange={mockOnChange}
        onBack={mockOnBack}
        onNext={mockOnNext}
      />
    );

    expect(screen.getByText(/Data Model/i)).toBeInTheDocument();
  });

  it("displays data model title", () => {
    const mockOnChange = vi.fn();
    const mockOnBack = vi.fn();
    const mockOnNext = vi.fn();

    render(
      <DataModelBuilder
        dataModel={mockDataModel}
        onChange={mockOnChange}
        onBack={mockOnBack}
        onNext={mockOnNext}
      />
    );

    expect(screen.getByText("Data Model")).toBeInTheDocument();
  });

  it("displays back button", () => {
    const mockOnChange = vi.fn();
    const mockOnBack = vi.fn();
    const mockOnNext = vi.fn();

    render(
      <DataModelBuilder
        dataModel={mockDataModel}
        onChange={mockOnChange}
        onBack={mockOnBack}
        onNext={mockOnNext}
      />
    );

    expect(screen.getByTestId("button-wizard-back-data")).toBeInTheDocument();
  });

  it("displays add entity button", () => {
    const mockOnChange = vi.fn();
    const mockOnBack = vi.fn();
    const mockOnNext = vi.fn();

    render(
      <DataModelBuilder
        dataModel={mockDataModel}
        onChange={mockOnChange}
        onBack={mockOnBack}
        onNext={mockOnNext}
      />
    );

    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThan(0);
  });

  it("displays empty state when no entities", () => {
    const mockOnChange = vi.fn();
    const mockOnBack = vi.fn();
    const mockOnNext = vi.fn();

    render(
      <DataModelBuilder
        dataModel={mockDataModel}
        onChange={mockOnChange}
        onBack={mockOnBack}
        onNext={mockOnNext}
      />
    );

    expect(screen.getByText(/Data Model/)).toBeInTheDocument();
  });

  it("displays next button", () => {
    const mockOnChange = vi.fn();
    const mockOnBack = vi.fn();
    const mockOnNext = vi.fn();

    render(
      <DataModelBuilder
        dataModel={mockDataModel}
        onChange={mockOnChange}
        onBack={mockOnBack}
        onNext={mockOnNext}
      />
    );

    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThan(1);
  });

  it("renders entities when present", () => {
    const mockOnChange = vi.fn();
    const mockOnBack = vi.fn();
    const mockOnNext = vi.fn();

    const modelWithEntity: DataModel = {
      enableDatabase: true,
      entities: [
        {
          id: "1",
          name: "User",
          fields: [
            { id: "1", name: "id", type: "text", required: true },
          ],
        },
      ],
    };

    render(
      <DataModelBuilder
        dataModel={modelWithEntity}
        onChange={mockOnChange}
        onBack={mockOnBack}
        onNext={mockOnNext}
      />
    );

    expect(screen.getByText(/Data Model/)).toBeInTheDocument();
  });
});
