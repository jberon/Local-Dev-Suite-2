import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TableSidebar } from "./table-sidebar";

describe("TableSidebar", () => {
  const mockProps = {
    tables: [
      { table_name: "users", column_count: 5 },
      { table_name: "posts", column_count: 8 },
    ],
    tablesLoading: false,
    stats: {
      tables: [],
      databaseSize: "10 MB",
      tableCount: 2,
    },
    statsLoading: false,
    selectedTable: "users",
    searchQuery: "",
    onSearchChange: vi.fn(),
    onSelectTable: vi.fn(),
    onRefresh: vi.fn(),
  };

  it("renders sidebar header", () => {
    render(<TableSidebar {...mockProps} />);
    expect(screen.getByText("Database Explorer")).toBeInTheDocument();
  });

  it("renders search input", () => {
    render(<TableSidebar {...mockProps} />);
    expect(screen.getByTestId("input-table-search")).toBeInTheDocument();
  });

  it("renders database info section", () => {
    render(<TableSidebar {...mockProps} />);
    expect(screen.getByText("2 tables")).toBeInTheDocument();
    expect(screen.getByText("10 MB")).toBeInTheDocument();
  });

  it("renders table list", () => {
    render(<TableSidebar {...mockProps} />);
    expect(screen.getByTestId("button-table-users")).toBeInTheDocument();
    expect(screen.getByTestId("button-table-posts")).toBeInTheDocument();
  });

  it("displays column counts as badges", () => {
    render(<TableSidebar {...mockProps} />);
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("8")).toBeInTheDocument();
  });

  it("calls onSelectTable when table is clicked", () => {
    const onSelectTable = vi.fn();
    render(
      <TableSidebar
        {...mockProps}
        onSelectTable={onSelectTable}
      />
    );
    fireEvent.click(screen.getByTestId("button-table-posts"));
    expect(onSelectTable).toHaveBeenCalledWith("posts");
  });

  it("calls onSearchChange when search input changes", () => {
    const onSearchChange = vi.fn();
    render(
      <TableSidebar
        {...mockProps}
        onSearchChange={onSearchChange}
      />
    );
    const searchInput = screen.getByTestId("input-table-search");
    fireEvent.change(searchInput, { target: { value: "user" } });
    expect(onSearchChange).toHaveBeenCalledWith("user");
  });

  it("calls onRefresh when refresh button is clicked", () => {
    const onRefresh = vi.fn();
    render(
      <TableSidebar
        {...mockProps}
        onRefresh={onRefresh}
      />
    );
    fireEvent.click(screen.getByTestId("button-refresh-tables"));
    expect(onRefresh).toHaveBeenCalled();
  });

  it("renders loading state for tables", () => {
    const { container } = render(
      <TableSidebar
        {...mockProps}
        tablesLoading={true}
        tables={[]}
      />
    );
    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(0);
  });

  it("renders loading state for stats", () => {
    const { container } = render(
      <TableSidebar
        {...mockProps}
        statsLoading={true}
      />
    );
    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(0);
  });
});
