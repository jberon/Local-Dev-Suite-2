import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { OnboardingBanner, shouldShowOnboardingBanner } from "./onboarding-banner";

describe("shouldShowOnboardingBanner", () => {
  it("returns false when completed", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation((key) => {
      if (key === "localforge-onboarding-completed") return "true";
      return null;
    });
    expect(shouldShowOnboardingBanner()).toBe(false);
    vi.restoreAllMocks();
  });

  it("returns true when skipped", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation((key) => {
      if (key === "localforge-onboarding-completed") return null;
      if (key === "localforge-onboarding-skipped") return "true";
      return null;
    });
    expect(shouldShowOnboardingBanner()).toBe(true);
    vi.restoreAllMocks();
  });
});

describe("OnboardingBanner", () => {
  it("renders welcome title", () => {
    render(<OnboardingBanner onDismiss={vi.fn()} onCreateProject={vi.fn()} />);
    expect(screen.getByTestId("text-onboarding-title")).toHaveTextContent("Welcome to the Agent Control Center");
  });

  it("renders create and dismiss buttons", () => {
    render(<OnboardingBanner onDismiss={vi.fn()} onCreateProject={vi.fn()} />);
    expect(screen.getByTestId("button-onboarding-create")).toBeInTheDocument();
    expect(screen.getByTestId("button-onboarding-dismiss")).toBeInTheDocument();
  });

  it("renders onboarding banner container", () => {
    render(<OnboardingBanner onDismiss={vi.fn()} onCreateProject={vi.fn()} />);
    expect(screen.getByTestId("onboarding-banner")).toBeInTheDocument();
  });
});
