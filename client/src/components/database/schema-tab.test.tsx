import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SchemaTab } from "./schema-tab";

describe("SchemaTab", () => {
  it("renders loading skeleton when loading", () => {
    const { container } = render(
      <SchemaTab
        tableSchema={undefined}
        schemaLoading={true}
      />
    );
    expect(container.querySelector(".animate-pulse")).toBeInTheDocument();
  });

  it("renders columns section", () => {
    const tableSchema = {
      columns: [
        {
          column_name: "id",
          data_type: "integer",
          character_maximum_length: null,
          is_nullable: "NO",
          column_default: null,
          ordinal_position: 1,
        },
        {
          column_name: "name",
          data_type: "character varying",
          character_maximum_length: 255,
          is_nullable: "YES",
          column_default: null,
          ordinal_position: 2,
        },
      ],
      constraints: [],
      indexes: [],
    };

    render(
      <SchemaTab
        tableSchema={tableSchema}
        schemaLoading={false}
      />
    );

    expect(screen.getByText(/Columns \(2\)/)).toBeInTheDocument();
    expect(screen.getByText("id")).toBeInTheDocument();
    expect(screen.getByText("name")).toBeInTheDocument();
    expect(screen.getByText("integer")).toBeInTheDocument();
  });

  it("renders constraints section", () => {
    const tableSchema = {
      columns: [],
      constraints: [
        {
          constraint_name: "pk_test",
          constraint_type: "PRIMARY KEY",
          column_name: "id",
          foreign_table_name: null,
          foreign_column_name: null,
        },
        {
          constraint_name: "fk_test",
          constraint_type: "FOREIGN KEY",
          column_name: "user_id",
          foreign_table_name: "users",
          foreign_column_name: "id",
        },
      ],
      indexes: [],
    };

    render(
      <SchemaTab
        tableSchema={tableSchema}
        schemaLoading={false}
      />
    );

    expect(screen.getByText(/Constraints \(2\)/)).toBeInTheDocument();
    expect(screen.getByText("pk_test")).toBeInTheDocument();
    expect(screen.getByText("fk_test")).toBeInTheDocument();
    expect(screen.getByText("PRIMARY KEY")).toBeInTheDocument();
  });

  it("renders indexes section", () => {
    const tableSchema = {
      columns: [],
      constraints: [],
      indexes: [
        {
          indexname: "idx_test",
          indexdef: "CREATE INDEX idx_test ON test_table (id)",
        },
      ],
    };

    render(
      <SchemaTab
        tableSchema={tableSchema}
        schemaLoading={false}
      />
    );

    expect(screen.getByText(/Indexes \(1\)/)).toBeInTheDocument();
    expect(screen.getByText("idx_test")).toBeInTheDocument();
  });

  it("renders nullable badge for nullable columns", () => {
    const tableSchema = {
      columns: [
        {
          column_name: "optional_field",
          data_type: "text",
          character_maximum_length: null,
          is_nullable: "YES",
          column_default: null,
          ordinal_position: 1,
        },
      ],
      constraints: [],
      indexes: [],
    };

    render(
      <SchemaTab
        tableSchema={tableSchema}
        schemaLoading={false}
      />
    );

    expect(screen.getByText("nullable")).toBeInTheDocument();
  });

  it("renders required badge for non-nullable columns", () => {
    const tableSchema = {
      columns: [
        {
          column_name: "required_field",
          data_type: "text",
          character_maximum_length: null,
          is_nullable: "NO",
          column_default: null,
          ordinal_position: 1,
        },
      ],
      constraints: [],
      indexes: [],
    };

    render(
      <SchemaTab
        tableSchema={tableSchema}
        schemaLoading={false}
      />
    );

    expect(screen.getByText("required")).toBeInTheDocument();
  });
});
