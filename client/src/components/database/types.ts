export interface TableInfo {
  table_name: string;
  column_count: number;
}

export interface ColumnInfo {
  column_name: string;
  data_type: string;
  character_maximum_length: number | null;
  is_nullable: string;
  column_default: string | null;
  ordinal_position: number;
}

export interface ConstraintInfo {
  constraint_name: string;
  constraint_type: string;
  column_name: string;
  foreign_table_name: string | null;
  foreign_column_name: string | null;
}

export interface IndexInfo {
  indexname: string;
  indexdef: string;
}

export interface TableSchema {
  columns: ColumnInfo[];
  constraints: ConstraintInfo[];
  indexes: IndexInfo[];
}

export interface TableDataResponse {
  data: Record<string, unknown>[];
  total: number;
  limit: number;
  offset: number;
}

export interface QueryResult {
  rows: Record<string, unknown>[];
  rowCount: number;
  duration: number;
}

export interface DatabaseStats {
  tables: Array<{
    table_name: string;
    row_count: number;
    dead_rows: number;
    last_vacuum: string | null;
  }>;
  databaseSize: string;
  tableCount: number;
}

export function renderDataValue(value: unknown): string {
  if (value === null) return "NULL";
  if (value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
