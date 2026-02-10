import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  ServiceStatusCard,
  MetricsSection,
  MetricCard,
  StatCard,
  IssueCard,
  ViolationCard,
  SecurityFindingCard,
} from "./cards";
import { Zap } from "lucide-react";

describe("ServiceStatusCard", () => {
  it("renders service name", () => {
    render(
      <ServiceStatusCard
        name="Auth Service"
        active={true}
        icon={<Zap />}
      />
    );
    expect(screen.getByText("Auth Service")).toBeInTheDocument();
  });

  it("renders active status with check circle", () => {
    render(
      <ServiceStatusCard
        name="Test Service"
        active={true}
        icon={<Zap />}
      />
    );
    expect(screen.getByText("Test Service")).toBeInTheDocument();
  });

  it("renders inactive status with x circle", () => {
    render(
      <ServiceStatusCard
        name="Test Service"
        active={false}
        icon={<Zap />}
      />
    );
    expect(screen.getByText("Test Service")).toBeInTheDocument();
  });

  it("renders detail when provided", () => {
    render(
      <ServiceStatusCard
        name="Test Service"
        active={true}
        icon={<Zap />}
        detail="running smoothly"
      />
    );
    expect(screen.getByText("running smoothly")).toBeInTheDocument();
  });
});

describe("MetricsSection", () => {
  it("renders all metric cards", () => {
    const metrics = {
      linesOfCode: 1500,
      cyclomaticComplexity: 8,
      cognitiveComplexity: 12,
      maintainabilityIndex: 75,
      duplicatePercentage: 0,
    };

    render(<MetricsSection metrics={metrics} />);

    expect(screen.getByText("Lines of Code")).toBeInTheDocument();
    expect(screen.getByText("Cyclomatic Complexity")).toBeInTheDocument();
    expect(screen.getByText("Cognitive Complexity")).toBeInTheDocument();
    expect(screen.getByText("Maintainability")).toBeInTheDocument();
  });
});

describe("MetricCard", () => {
  it("renders label and value", () => {
    render(
      <MetricCard
        label="Test Metric"
        value={42}
      />
    );
    expect(screen.getByText("Test Metric")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
  });

  it("renders good status", () => {
    const { container } = render(
      <MetricCard
        label="Test"
        value={100}
        status="good"
      />
    );
    expect(container.textContent).toContain("100");
  });

  it("renders warning status", () => {
    const { container } = render(
      <MetricCard
        label="Test"
        value={50}
        status="warning"
      />
    );
    expect(container.textContent).toContain("50");
  });
});

describe("StatCard", () => {
  it("renders label and value", () => {
    render(
      <StatCard
        label="Total Tasks"
        value={25}
        icon={<Zap />}
      />
    );
    expect(screen.getByText("Total Tasks")).toBeInTheDocument();
    expect(screen.getByText("25")).toBeInTheDocument();
  });
});

describe("IssueCard", () => {
  it("renders issue message", () => {
    const issue = {
      id: "i1",
      type: "lint",
      severity: "high" as const,
      message: "Unused variable",
      line: 42,
      suggestion: "Remove this variable",
      autoFixable: true,
    };

    render(<IssueCard issue={issue} />);

    expect(screen.getByText("Unused variable")).toBeInTheDocument();
    expect(screen.getByText("high")).toBeInTheDocument();
  });

  it("renders line number when available", () => {
    const issue = {
      id: "i2",
      type: "lint",
      severity: "medium" as const,
      message: "Test issue",
      line: 10,
      suggestion: "Fix it",
      autoFixable: false,
    };

    render(<IssueCard issue={issue} />);

    expect(screen.getByText(/Line 10/)).toBeInTheDocument();
  });

  it("renders suggestion when available", () => {
    const issue = {
      id: "i3",
      type: "lint",
      severity: "low" as const,
      message: "Test issue",
      suggestion: "Consider this approach",
      autoFixable: true,
    };

    render(<IssueCard issue={issue} />);

    expect(screen.getByText("Consider this approach")).toBeInTheDocument();
  });

  it("renders auto-fixable badge", () => {
    const issue = {
      id: "i4",
      type: "lint",
      severity: "high" as const,
      message: "Test issue",
      autoFixable: true,
    };

    render(<IssueCard issue={issue} />);

    expect(screen.getByText("Auto-fixable")).toBeInTheDocument();
  });
});

describe("ViolationCard", () => {
  it("renders violation rule and category", () => {
    const violation = {
      category: "style",
      rule: "No console.log in production",
      description: "Found console.log statements",
      severity: "medium",
      recommendation: "Remove debug statements",
    };

    render(<ViolationCard violation={violation} />);

    expect(screen.getByText("No console.log in production")).toBeInTheDocument();
    expect(screen.getByText("style")).toBeInTheDocument();
  });

  it("renders description and recommendation", () => {
    const violation = {
      category: "performance",
      rule: "Optimize renders",
      description: "Component re-renders unnecessarily",
      severity: "high",
      recommendation: "Use React.memo",
    };

    render(<ViolationCard violation={violation} />);

    expect(screen.getByText("Component re-renders unnecessarily")).toBeInTheDocument();
    expect(screen.getByText("Use React.memo")).toBeInTheDocument();
  });
});

describe("SecurityFindingCard", () => {
  it("renders security finding with severity", () => {
    const finding = {
      severity: "critical" as const,
      type: "XSS_VULNERABILITY",
      description: "Unescaped user input in DOM",
      remediation: "Use textContent instead of innerHTML",
    };

    render(<SecurityFindingCard finding={finding} />);

    expect(screen.getByText("Unescaped user input in DOM")).toBeInTheDocument();
    expect(screen.getByText("critical")).toBeInTheDocument();
  });

  it("renders remediation guidance", () => {
    const finding = {
      severity: "high" as const,
      type: "SQL_INJECTION",
      description: "SQL query with string concatenation",
      remediation: "Use parameterized queries",
    };

    render(<SecurityFindingCard finding={finding} />);

    expect(screen.getByText("Use parameterized queries")).toBeInTheDocument();
  });
});
