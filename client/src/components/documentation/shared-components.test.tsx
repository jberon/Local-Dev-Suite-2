import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { FeatureItem, ArchSection, SubSystem } from "./shared-components";
import { Zap, Shield, Brain } from "lucide-react";

describe("FeatureItem", () => {
  it("renders feature with icon and title", () => {
    render(
      <FeatureItem
        icon={Zap}
        title="Fast Processing"
        description="Lightning quick results"
      />
    );

    expect(screen.getByText("Fast Processing")).toBeInTheDocument();
    expect(screen.getByText("Lightning quick results")).toBeInTheDocument();
  });

  it("displays icon in the component", () => {
    const { container } = render(
      <FeatureItem
        icon={Zap}
        title="Test Title"
        description="Test Description"
      />
    );

    expect(container.querySelector("svg")).toBeInTheDocument();
  });
});

describe("ArchSection", () => {
  it("renders section with icon and title", () => {
    render(
      <ArchSection
        icon={Shield}
        title="Security Features"
        description="This is a security section"
        testId="test-section"
        children={<div>Content here</div>}
      />
    );

    expect(screen.getByText("Security Features")).toBeInTheDocument();
    expect(screen.getByText("This is a security section")).toBeInTheDocument();
  });

  it("renders children content", () => {
    render(
      <ArchSection
        icon={Shield}
        title="Test Section"
        description="Test description"
        testId="test-section"
        children={<div data-testid="child-content">Child content</div>}
      />
    );

    expect(screen.getByTestId("child-content")).toBeInTheDocument();
    expect(screen.getByText("Child content")).toBeInTheDocument();
  });

  it("sets correct test id", () => {
    const { container } = render(
      <ArchSection
        icon={Shield}
        title="Test"
        description="Test"
        testId="custom-test-id"
        children={null}
      />
    );

    expect(container.querySelector('[data-testid="custom-test-id"]')).toBeInTheDocument();
  });

  it("displays icon in section", () => {
    const { container } = render(
      <ArchSection
        icon={Brain}
        title="Test"
        description="Test"
        testId="test"
        children={null}
      />
    );

    expect(container.querySelector("svg")).toBeInTheDocument();
  });
});

describe("SubSystem", () => {
  it("renders subsystem title", () => {
    render(
      <SubSystem
        title="Learning Systems"
        items={[]}
      />
    );

    expect(screen.getByText("Learning Systems")).toBeInTheDocument();
  });

  it("renders subsystem items", () => {
    const items = [
      { name: "Service A", detail: "Details for A" },
      { name: "Service B", detail: "Details for B" },
    ];

    render(
      <SubSystem
        title="Services"
        items={items}
      />
    );

    expect(screen.getByText("Service A")).toBeInTheDocument();
    expect(screen.getByText("Service B")).toBeInTheDocument();
    expect(screen.getByText(/Details for A/)).toBeInTheDocument();
    expect(screen.getByText(/Details for B/)).toBeInTheDocument();
  });

  it("renders service names in bold", () => {
    const items = [
      { name: "MyService", detail: "Description" },
    ];

    render(
      <SubSystem
        title="Test"
        items={items}
      />
    );

    expect(screen.getByText("MyService")).toBeInTheDocument();
  });

  it("displays empty list when no items", () => {
    render(
      <SubSystem
        title="Empty Services"
        items={[]}
      />
    );

    expect(screen.getByText("Empty Services")).toBeInTheDocument();
  });
});
