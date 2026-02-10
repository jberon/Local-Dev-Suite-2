import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { FormattedMessageContent, SuggestionChips, getStatusFromPhase } from "./message-content";

describe("FormattedMessageContent", () => {
  it("renders plain text content", () => {
    render(<FormattedMessageContent content="Hello world" />);
    expect(screen.getByText("Hello world")).toBeInTheDocument();
  });

  it("renders headings from markdown", () => {
    render(<FormattedMessageContent content="# Main Title" />);
    expect(screen.getByText("Main Title")).toBeInTheDocument();
  });

  it("renders code blocks", () => {
    render(<FormattedMessageContent content={"```\nconst x = 1;\n```"} />);
    expect(screen.getByText("const x = 1;")).toBeInTheDocument();
    expect(screen.getByText("Code")).toBeInTheDocument();
  });

  it("renders bullet list items", () => {
    render(<FormattedMessageContent content={"- Item one\n- Item two"} />);
    expect(screen.getByText("Item one")).toBeInTheDocument();
    expect(screen.getByText("Item two")).toBeInTheDocument();
  });

  it("renders numbered list items", () => {
    render(<FormattedMessageContent content={"1. First\n2. Second"} />);
    expect(screen.getByText("First")).toBeInTheDocument();
    expect(screen.getByText("Second")).toBeInTheDocument();
  });
});

describe("SuggestionChips", () => {
  it("renders suggestion chips", () => {
    render(<SuggestionChips onSend={vi.fn()} />);
    expect(screen.getByTestId("suggestion-chips")).toBeInTheDocument();
  });

  it("displays exactly 4 chips", () => {
    render(<SuggestionChips onSend={vi.fn()} />);
    const chips = screen.getByTestId("suggestion-chips").children;
    expect(chips.length).toBe(4);
  });

  it("calls onSend when a chip is clicked", () => {
    const onSend = vi.fn();
    render(<SuggestionChips onSend={onSend} />);
    const firstChip = screen.getByTestId("suggestion-chips").children[0] as HTMLElement;
    fireEvent.click(firstChip);
    expect(onSend).toHaveBeenCalledTimes(1);
  });
});

describe("getStatusFromPhase", () => {
  it("returns thinking for null phase", () => {
    expect(getStatusFromPhase(null)).toBe("thinking");
  });

  it("returns building for build phase", () => {
    expect(getStatusFromPhase("building code")).toBe("building");
  });

  it("returns generating for generate phase", () => {
    expect(getStatusFromPhase("generating files")).toBe("generating");
  });

  it("returns complete for completed phase", () => {
    expect(getStatusFromPhase("completed")).toBe("complete");
  });

  it("returns searching for search phase", () => {
    expect(getStatusFromPhase("searching web")).toBe("searching");
  });
});
