import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { SearchTabContent } from "./search-tab";

describe("SearchTabContent", () => {
  const baseProps = {
    codeSearchQuery: "",
    codeSearchResults: [],
    generatedFiles: [],
    onSearchChange: vi.fn(),
    onResultClick: vi.fn(),
  };

  it("renders search input", () => {
    render(<SearchTabContent {...baseProps} />);
    expect(screen.getByTestId("input-code-search")).toBeInTheDocument();
  });

  it("shows hint when query is too short", () => {
    render(<SearchTabContent {...baseProps} />);
    expect(screen.getByText("Enter at least 2 characters to search")).toBeInTheDocument();
  });

  it("shows no results message when query has no matches", () => {
    render(<SearchTabContent {...baseProps} codeSearchQuery="foobar" />);
    expect(screen.getByText(/No results found for "foobar"/)).toBeInTheDocument();
  });

  it("renders search results", () => {
    const results = [
      { file: "index.ts", line: 5, content: "const x = 1;", match: "x" },
    ];
    render(<SearchTabContent {...baseProps} codeSearchQuery="x" codeSearchResults={results} />);
    expect(screen.getByTestId("search-result-0")).toBeInTheDocument();
    expect(screen.getByText("index.ts")).toBeInTheDocument();
    expect(screen.getByText("1 results")).toBeInTheDocument();
  });
});
