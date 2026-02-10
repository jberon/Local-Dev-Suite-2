import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryResults } from "./query-results";

describe("QueryResults", () => {
  it("renders loading skeleton when pending", () => {
    const { container } = render(
      <QueryResults
        isPending={true}
        error={null}
        data={undefined}
      />
    );
    expect(container.querySelector(".animate-pulse")).toBeInTheDocument();
  });

  it("renders error message when error occurs", () => {
    const error = new Error("Database connection failed");
    render(
      <QueryResults
        isPending={false}
        error={error}
        data={undefined}
      />
    );

    expect(screen.getByText("Database connection failed")).toBeInTheDocument();
  });

  it("renders empty state when no data provided", () => {
    render(
      <QueryResults
        isPending={false}
        error={null}
        data={undefined}
        showEmptyIcon={false}
      />
    );

    expect(
      screen.getByText("Enter a query and click Run to see results")
    ).toBeInTheDocument();
  });

  it("renders empty state with icon when showEmptyIcon is true", () => {
    render(
      <QueryResults
        isPending={false}
        error={null}
        data={undefined}
        showEmptyIcon={true}
      />
    );

    expect(
      screen.getByText("Select a table to view data or run a query")
    ).toBeInTheDocument();
  });

  it("renders query results table with data", () => {
    const data = {
      rows: [
        { id: "1", name: "Alice", age: 30 },
        { id: "2", name: "Bob", age: 25 },
      ],
      rowCount: 2,
      duration: 150,
    };

    render(
      <QueryResults
        isPending={false}
        error={null}
        data={data}
      />
    );

    expect(screen.getByText("2 rows returned in 150ms")).toBeInTheDocument();
    expect(screen.getByText("id")).toBeInTheDocument();
    expect(screen.getByText("name")).toBeInTheDocument();
    expect(screen.getByText("Alice")).toBeInTheDocument();
  });

  it("renders no results message when query returns empty array", () => {
    const data = {
      rows: [],
      rowCount: 0,
      duration: 50,
    };

    render(
      <QueryResults
        isPending={false}
        error={null}
        data={data}
      />
    );

    expect(screen.getByText("Query returned no results")).toBeInTheDocument();
  });
});
