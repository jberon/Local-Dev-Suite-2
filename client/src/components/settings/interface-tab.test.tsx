import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { InterfaceTab } from "./interface-tab";

describe("InterfaceTab", () => {
  it("renders without crashing", () => {
    const mockSetExperienceLevel = vi.fn();
    const mockToggleTheme = vi.fn();
    const mockSaveInterfaceSettings = vi.fn();

    render(
      <InterfaceTab
        experienceLevel="beginner"
        setExperienceLevel={mockSetExperienceLevel}
        isDarkMode={false}
        toggleTheme={mockToggleTheme}
        saveInterfaceSettings={mockSaveInterfaceSettings}
      />
    );

    expect(screen.getByTestId("section-interface")).toBeInTheDocument();
  });

  it("displays experience level options", () => {
    const mockSetExperienceLevel = vi.fn();
    const mockToggleTheme = vi.fn();
    const mockSaveInterfaceSettings = vi.fn();

    render(
      <InterfaceTab
        experienceLevel="beginner"
        setExperienceLevel={mockSetExperienceLevel}
        isDarkMode={false}
        toggleTheme={mockToggleTheme}
        saveInterfaceSettings={mockSaveInterfaceSettings}
      />
    );

    expect(screen.getByTestId("option-level-beginner")).toBeInTheDocument();
    expect(screen.getByTestId("option-level-intermediate")).toBeInTheDocument();
    expect(screen.getByTestId("option-level-advanced")).toBeInTheDocument();
  });

  it("displays theme toggle switch", () => {
    const mockSetExperienceLevel = vi.fn();
    const mockToggleTheme = vi.fn();
    const mockSaveInterfaceSettings = vi.fn();

    render(
      <InterfaceTab
        experienceLevel="beginner"
        setExperienceLevel={mockSetExperienceLevel}
        isDarkMode={false}
        toggleTheme={mockToggleTheme}
        saveInterfaceSettings={mockSaveInterfaceSettings}
      />
    );

    expect(screen.getByTestId("switch-settings-dark-mode")).toBeInTheDocument();
  });

  it("displays current theme text", () => {
    const mockSetExperienceLevel = vi.fn();
    const mockToggleTheme = vi.fn();
    const mockSaveInterfaceSettings = vi.fn();

    render(
      <InterfaceTab
        experienceLevel="beginner"
        setExperienceLevel={mockSetExperienceLevel}
        isDarkMode={false}
        toggleTheme={mockToggleTheme}
        saveInterfaceSettings={mockSaveInterfaceSettings}
      />
    );

    expect(screen.getByTestId("text-current-theme")).toBeInTheDocument();
  });

  it("displays keyboard shortcuts", () => {
    const mockSetExperienceLevel = vi.fn();
    const mockToggleTheme = vi.fn();
    const mockSaveInterfaceSettings = vi.fn();

    render(
      <InterfaceTab
        experienceLevel="beginner"
        setExperienceLevel={mockSetExperienceLevel}
        isDarkMode={false}
        toggleTheme={mockToggleTheme}
        saveInterfaceSettings={mockSaveInterfaceSettings}
      />
    );

    expect(screen.getByText(/Keyboard Shortcuts/i)).toBeInTheDocument();
    expect(screen.getByTestId("shortcut-row-0")).toBeInTheDocument();
  });

  it("displays save interface settings button", () => {
    const mockSetExperienceLevel = vi.fn();
    const mockToggleTheme = vi.fn();
    const mockSaveInterfaceSettings = vi.fn();

    render(
      <InterfaceTab
        experienceLevel="beginner"
        setExperienceLevel={mockSetExperienceLevel}
        isDarkMode={false}
        toggleTheme={mockToggleTheme}
        saveInterfaceSettings={mockSaveInterfaceSettings}
      />
    );

    expect(screen.getByTestId("button-save-interface")).toBeInTheDocument();
  });

  it("displays experience level heading", () => {
    const mockSetExperienceLevel = vi.fn();
    const mockToggleTheme = vi.fn();
    const mockSaveInterfaceSettings = vi.fn();

    render(
      <InterfaceTab
        experienceLevel="intermediate"
        setExperienceLevel={mockSetExperienceLevel}
        isDarkMode={false}
        toggleTheme={mockToggleTheme}
        saveInterfaceSettings={mockSaveInterfaceSettings}
      />
    );

    expect(screen.getByText(/Experience Level/i)).toBeInTheDocument();
  });
});
