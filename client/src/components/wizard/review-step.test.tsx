import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ReviewStep } from "./review-step";
import type { TemplateConfig } from "./types";
import type { DataModel } from "@shared/schema";

describe("ReviewStep", () => {
  const mockTemplate = {
    id: "simple",
    name: "Simple App",
    description: "A simple template",
    icon: () => <span>icon</span>,
    fields: [],
  } as any;

  const mockDataModel: DataModel = {
    enableDatabase: false,
    entities: [],
  };

  it("renders without crashing", () => {
    const mockOnBack = vi.fn();
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <ReviewStep
        template={mockTemplate}
        dataModel={mockDataModel}
        generatedPrompt="Create a simple app"
        llmConnected={false}
        isGenerating={false}
        onBack={mockOnBack}
        onGenerate={mockOnGenerate}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    expect(screen.getByText(/Review & Generate/i)).toBeInTheDocument();
  });

  it("displays review generate title", () => {
    const mockOnBack = vi.fn();
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <ReviewStep
        template={mockTemplate}
        dataModel={mockDataModel}
        generatedPrompt="Create a simple app"
        llmConnected={false}
        isGenerating={false}
        onBack={mockOnBack}
        onGenerate={mockOnGenerate}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    expect(screen.getByText(/Check the details before generating/i)).toBeInTheDocument();
  });

  it("displays back button", () => {
    const mockOnBack = vi.fn();
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <ReviewStep
        template={mockTemplate}
        dataModel={mockDataModel}
        generatedPrompt="Create a simple app"
        llmConnected={false}
        isGenerating={false}
        onBack={mockOnBack}
        onGenerate={mockOnGenerate}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    expect(screen.getByTestId("button-wizard-back-review")).toBeInTheDocument();
  });

  it("displays template name badge", () => {
    const mockOnBack = vi.fn();
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <ReviewStep
        template={mockTemplate}
        dataModel={mockDataModel}
        generatedPrompt="Create a simple app"
        llmConnected={false}
        isGenerating={false}
        onBack={mockOnBack}
        onGenerate={mockOnGenerate}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    expect(screen.getByText(/Simple App/)).toBeInTheDocument();
  });

  it("displays generated prompt", () => {
    const mockOnBack = vi.fn();
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <ReviewStep
        template={mockTemplate}
        dataModel={mockDataModel}
        generatedPrompt="Create a simple app"
        llmConnected={true}
        isGenerating={false}
        onBack={mockOnBack}
        onGenerate={mockOnGenerate}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    expect(screen.getByText(/Create a simple app/)).toBeInTheDocument();
  });

  it("displays full stack badge when database enabled", () => {
    const mockOnBack = vi.fn();
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    const fullStackModel: DataModel = {
      enableDatabase: true,
      entities: [
        {
          id: "1",
          name: "User",
          fields: [{ id: "1", name: "id", type: "text", required: true }],
        },
      ],
    };

    render(
      <ReviewStep
        template={mockTemplate}
        dataModel={fullStackModel}
        generatedPrompt="Create a simple app"
        llmConnected={false}
        isGenerating={false}
        onBack={mockOnBack}
        onGenerate={mockOnGenerate}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    expect(screen.getByText(/Full-Stack/)).toBeInTheDocument();
  });

  it("displays production badge when production modules present", () => {
    const mockOnBack = vi.fn();
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    const productionModules = {
      authentication: true,
      authorization: false,
      testing: false,
      cicd: false,
      docker: false,
      migrations: false,
      logging: false,
      errorHandling: false,
      apiDocs: false,
      envConfig: false,
      rateLimiting: false,
      caching: false,
      monitoring: false,
      billing: false,
    };

    render(
      <ReviewStep
        template={mockTemplate}
        dataModel={mockDataModel}
        generatedPrompt="Create a simple app"
        llmConnected={false}
        isGenerating={false}
        onBack={mockOnBack}
        onGenerate={mockOnGenerate}
        onCheckConnection={mockOnCheckConnection}
        productionModules={productionModules}
      />
    );

    const productionBadges = screen.getAllByText(/Production/);
    expect(productionBadges.length).toBeGreaterThan(0);
  });

  it("displays generate button when connected", () => {
    const mockOnBack = vi.fn();
    const mockOnGenerate = vi.fn();
    const mockOnCheckConnection = vi.fn();

    render(
      <ReviewStep
        template={mockTemplate}
        dataModel={mockDataModel}
        generatedPrompt="Create a simple app"
        llmConnected={true}
        isGenerating={false}
        onBack={mockOnBack}
        onGenerate={mockOnGenerate}
        onCheckConnection={mockOnCheckConnection}
      />
    );

    const generateButtons = screen.getAllByText(/Generate/i);
    expect(generateButtons.length).toBeGreaterThan(0);
  });
});
