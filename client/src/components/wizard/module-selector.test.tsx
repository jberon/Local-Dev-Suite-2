import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ModuleSelector } from "./module-selector";
import type { ProductionModules } from "@shared/schema";

describe("ModuleSelector", () => {
  const mockModules: ProductionModules = {
    authentication: false,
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

  it("renders without crashing", () => {
    const mockOnChange = vi.fn();

    render(
      <ModuleSelector
        modules={mockModules}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText(/Authentication/i)).toBeInTheDocument();
  });

  it("displays authentication module", () => {
    const mockOnChange = vi.fn();

    render(
      <ModuleSelector
        modules={mockModules}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText(/Authentication/i)).toBeInTheDocument();
  });

  it("displays authorization module", () => {
    const mockOnChange = vi.fn();

    render(
      <ModuleSelector
        modules={mockModules}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText(/Authorization/i)).toBeInTheDocument();
  });

  it("displays testing module", () => {
    const mockOnChange = vi.fn();

    render(
      <ModuleSelector
        modules={mockModules}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText(/Testing Suite/i)).toBeInTheDocument();
  });

  it("displays CI/CD module", () => {
    const mockOnChange = vi.fn();

    render(
      <ModuleSelector
        modules={mockModules}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText(/CI\/CD Pipeline/i)).toBeInTheDocument();
  });

  it("displays Docker module", () => {
    const mockOnChange = vi.fn();

    render(
      <ModuleSelector
        modules={mockModules}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText(/Docker Support/i)).toBeInTheDocument();
  });

  it("displays module descriptions", () => {
    const mockOnChange = vi.fn();

    render(
      <ModuleSelector
        modules={mockModules}
        onChange={mockOnChange}
      />
    );

    expect(
      screen.getByText(/User login, signup, and session management/i)
    ).toBeInTheDocument();
  });

  it("renders module switches", () => {
    const mockOnChange = vi.fn();

    render(
      <ModuleSelector
        modules={mockModules}
        onChange={mockOnChange}
      />
    );

    const switches = screen.getAllByRole("switch");
    expect(switches.length).toBeGreaterThan(0);
  });

  it("disables modules when disabled prop is true", () => {
    const mockOnChange = vi.fn();

    render(
      <ModuleSelector
        modules={mockModules}
        onChange={mockOnChange}
        disabled={true}
      />
    );

    const switches = screen.getAllByRole("switch");
    expect(switches[0]).toBeDisabled();
  });

  it("displays module categories", () => {
    const mockOnChange = vi.fn();

    render(
      <ModuleSelector
        modules={mockModules}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText(/Database Migrations/i)).toBeInTheDocument();
  });
});
