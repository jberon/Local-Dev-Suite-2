import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { SkeletonPulse, friendlyStatus, formatTimeAgo, formatDuration, formatModelName } from "./control-center-utils";

describe("friendlyStatus", () => {
  it("maps known statuses", () => {
    expect(friendlyStatus("queued")).toBe("Waiting in line");
    expect(friendlyStatus("running")).toBe("Building");
    expect(friendlyStatus("completed")).toBe("Done");
    expect(friendlyStatus("failed")).toBe("Error");
    expect(friendlyStatus("cancelled")).toBe("Stopped");
    expect(friendlyStatus("paused")).toBe("Paused");
  });

  it("returns raw value for unknown status", () => {
    expect(friendlyStatus("unknown")).toBe("unknown");
  });
});

describe("formatTimeAgo", () => {
  it("formats seconds", () => {
    expect(formatTimeAgo(Date.now() - 30000)).toBe("30s ago");
  });

  it("formats minutes", () => {
    expect(formatTimeAgo(Date.now() - 120000)).toBe("2m ago");
  });

  it("formats hours", () => {
    expect(formatTimeAgo(Date.now() - 7200000)).toBe("2h ago");
  });

  it("formats days", () => {
    expect(formatTimeAgo(Date.now() - 172800000)).toBe("2d ago");
  });
});

describe("formatDuration", () => {
  it("formats seconds only", () => {
    expect(formatDuration(45000)).toBe("45s");
  });

  it("formats minutes and seconds", () => {
    expect(formatDuration(125000)).toBe("2m 5s");
  });
});

describe("formatModelName", () => {
  it("returns dash for null", () => {
    expect(formatModelName(null)).toBe("—");
  });

  it("extracts last part of path", () => {
    expect(formatModelName("org/model-name")).toBe("model-name");
  });

  it("truncates long names", () => {
    expect(formatModelName("a-very-long-model-name-that-exceeds-limit")).toBe("a-very-long-model-name...");
  });
});

describe("SkeletonPulse", () => {
  it("renders with custom className", () => {
    const { container } = render(<SkeletonPulse className="h-4 w-full" />);
    expect(container.firstChild).toHaveClass("animate-pulse");
  });
});
