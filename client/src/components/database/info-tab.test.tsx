import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { InfoTab } from "./info-tab";

describe("InfoTab", () => {
  it("renders loading skeleton when loading", () => {
    const { container } = render(
      <InfoTab
        stats={undefined}
        statsLoading={true}
        selectedTable="test_table"
      />
    );
    expect(container.querySelector(".animate-pulse")).toBeInTheDocument();
  });

  it("renders no statistics available when no stats", () => {
    render(
      <InfoTab
        stats={{
          tables: [],
          databaseSize: "1 MB",
          tableCount: 0,
        }}
        statsLoading={false}
        selectedTable="test_table"
      />
    );
    expect(screen.getByText("No statistics available")).toBeInTheDocument();
  });

  it("renders table statistics", () => {
    const stats = {
      tables: [
        {
          table_name: "test_table",
          row_count: 1000,
          dead_rows: 50,
          last_vacuum: new Date().toISOString(),
        },
      ],
      databaseSize: "1 MB",
      tableCount: 1,
    };

    render(
      <InfoTab
        stats={stats}
        statsLoading={false}
        selectedTable="test_table"
      />
    );

    expect(screen.getByText("Table Statistics")).toBeInTheDocument();
    expect(screen.getByText("Row Count")).toBeInTheDocument();
    expect(screen.getByText("1,000")).toBeInTheDocument();
    expect(screen.getByText("Dead Rows")).toBeInTheDocument();
    expect(screen.getByText("50")).toBeInTheDocument();
  });

  it("renders never for null last_vacuum", () => {
    const stats = {
      tables: [
        {
          table_name: "test_table",
          row_count: 100,
          dead_rows: 0,
          last_vacuum: null,
        },
      ],
      databaseSize: "1 MB",
      tableCount: 1,
    };

    render(
      <InfoTab
        stats={stats}
        statsLoading={false}
        selectedTable="test_table"
      />
    );

    expect(screen.getByText("Never")).toBeInTheDocument();
  });
});
