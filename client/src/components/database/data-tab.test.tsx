import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { DataTab } from "./data-tab";

describe("DataTab", () => {
  it("renders loading skeleton when loading", () => {
    const { container } = render(
      <DataTab
        tableData={undefined}
        dataLoading={true}
        dataPage={0}
        pageSize={10}
        onPageChange={() => {}}
      />
    );
    expect(container.querySelector(".animate-pulse")).toBeInTheDocument();
  });

  it("renders empty state when no data", () => {
    render(
      <DataTab
        tableData={undefined}
        dataLoading={false}
        dataPage={0}
        pageSize={10}
        onPageChange={() => {}}
      />
    );
    expect(screen.getByText("No data found in this table")).toBeInTheDocument();
  });

  it("renders table with data", () => {
    const tableData = {
      data: [
        { id: "1", name: "Test", value: 100 },
        { id: "2", name: "Demo", value: 200 },
      ],
      total: 2,
      limit: 10,
      offset: 0,
    };

    render(
      <DataTab
        tableData={tableData}
        dataLoading={false}
        dataPage={0}
        pageSize={10}
        onPageChange={() => {}}
      />
    );

    expect(screen.getByText("id")).toBeInTheDocument();
    expect(screen.getByText("name")).toBeInTheDocument();
    expect(screen.getByText("value")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("Test")).toBeInTheDocument();
  });

  it("renders pagination controls when needed", () => {
    const tableData = {
      data: Array.from({ length: 10 }, (_, i) => ({ id: String(i) })),
      total: 25,
      limit: 10,
      offset: 0,
    };

    render(
      <DataTab
        tableData={tableData}
        dataLoading={false}
        dataPage={0}
        pageSize={10}
        onPageChange={() => {}}
      />
    );

    expect(screen.getByTestId("button-prev-page")).toBeInTheDocument();
    expect(screen.getByTestId("button-next-page")).toBeInTheDocument();
  });

  it("disables previous button on first page", () => {
    const tableData = {
      data: Array.from({ length: 10 }, (_, i) => ({ id: String(i) })),
      total: 25,
      limit: 10,
      offset: 0,
    };

    render(
      <DataTab
        tableData={tableData}
        dataLoading={false}
        dataPage={0}
        pageSize={10}
        onPageChange={() => {}}
      />
    );

    expect(screen.getByTestId("button-prev-page")).toBeDisabled();
  });

  it("disables next button on last page", () => {
    const tableData = {
      data: Array.from({ length: 5 }, (_, i) => ({ id: String(i) })),
      total: 15,
      limit: 10,
      offset: 10,
    };

    render(
      <DataTab
        tableData={tableData}
        dataLoading={false}
        dataPage={1}
        pageSize={10}
        onPageChange={() => {}}
      />
    );

    expect(screen.getByTestId("button-next-page")).toBeDisabled();
  });
});
