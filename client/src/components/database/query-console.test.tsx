import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryConsole } from "./query-console";

describe("QueryConsole", () => {
  it("renders textarea and run button", () => {
    render(
      <QueryConsole
        queryText=""
        onQueryTextChange={() => {}}
        onRunQuery={() => {}}
        isPending={false}
        error={null}
        data={undefined}
      />
    );

    expect(screen.getByTestId("input-query")).toBeInTheDocument();
    expect(screen.getByTestId("button-run-query")).toBeInTheDocument();
  });

  it("updates query text on input change", () => {
    const onQueryTextChange = vi.fn();
    render(
      <QueryConsole
        queryText="SELECT * FROM users"
        onQueryTextChange={onQueryTextChange}
        onRunQuery={() => {}}
        isPending={false}
        error={null}
        data={undefined}
      />
    );

    const textarea = screen.getByTestId("input-query") as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: "SELECT id FROM users" } });

    expect(onQueryTextChange).toHaveBeenCalledWith("SELECT id FROM users");
  });

  it("calls onRunQuery when button is clicked", () => {
    const onRunQuery = vi.fn();
    render(
      <QueryConsole
        queryText="SELECT * FROM users"
        onQueryTextChange={() => {}}
        onRunQuery={onRunQuery}
        isPending={false}
        error={null}
        data={undefined}
      />
    );

    fireEvent.click(screen.getByTestId("button-run-query"));
    expect(onRunQuery).toHaveBeenCalled();
  });

  it("disables run button when pending", () => {
    render(
      <QueryConsole
        queryText="SELECT * FROM users"
        onQueryTextChange={() => {}}
        onRunQuery={() => {}}
        isPending={true}
        error={null}
        data={undefined}
      />
    );

    expect(screen.getByTestId("button-run-query")).toBeDisabled();
  });

  it("renders help text about query restrictions", () => {
    render(
      <QueryConsole
        queryText=""
        onQueryTextChange={() => {}}
        onRunQuery={() => {}}
        isPending={false}
        error={null}
        data={undefined}
      />
    );

    expect(
      screen.getByText(/Only SELECT, EXPLAIN, and WITH queries are allowed/)
    ).toBeInTheDocument();
  });

  it("renders custom test ids", () => {
    render(
      <QueryConsole
        queryText=""
        onQueryTextChange={() => {}}
        onRunQuery={() => {}}
        isPending={false}
        error={null}
        data={undefined}
        inputTestId="custom-input"
        buttonTestId="custom-button"
      />
    );

    expect(screen.getByTestId("custom-input")).toBeInTheDocument();
    expect(screen.getByTestId("custom-button")).toBeInTheDocument();
  });
});
