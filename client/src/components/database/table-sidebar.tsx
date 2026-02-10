import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Database, Table2, RefreshCw, Search } from "lucide-react";
import type { TableInfo, DatabaseStats } from "./types";

interface TableSidebarProps {
  tables: TableInfo[];
  tablesLoading: boolean;
  stats: DatabaseStats | undefined;
  statsLoading: boolean;
  selectedTable: string | null;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSelectTable: (tableName: string) => void;
  onRefresh: () => void;
}

export function TableSidebar({
  tables,
  tablesLoading,
  stats,
  statsLoading,
  selectedTable,
  searchQuery,
  onSearchChange,
  onSelectTable,
  onRefresh,
}: TableSidebarProps) {
  return (
    <div className="w-64 border-r bg-sidebar flex flex-col">
      <div className="p-3 border-b">
        <div className="flex items-center gap-2 mb-3">
          <Database className="w-4 h-4 text-muted-foreground" />
          <span className="font-medium text-sm">Database Explorer</span>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-2 top-2.5 text-muted-foreground" />
          <Input
            placeholder="Search tables..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-8 h-9"
            data-testid="input-table-search"
          />
        </div>
      </div>

      <div className="p-2 border-b">
        <div className="text-xs text-muted-foreground mb-1">Database Info</div>
        {statsLoading ? (
          <Skeleton className="h-4 w-20" />
        ) : (
          <div className="text-xs">
            <div>{stats?.tableCount} tables</div>
            <div>{stats?.databaseSize}</div>
          </div>
        )}
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2">
          {tablesLoading ? (
            Array(5).fill(0).map((_, i) => (
              <Skeleton key={i} className="h-8 mb-1" />
            ))
          ) : (
            tables.map((table) => (
              <button
                key={table.table_name}
                onClick={() => onSelectTable(table.table_name)}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm text-left hover-elevate ${
                  selectedTable === table.table_name ? "bg-accent" : ""
                }`}
                data-testid={`button-table-${table.table_name}`}
                aria-label={`Select table ${table.table_name}`}
              >
                <Table2 className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="truncate flex-1">{table.table_name}</span>
                <Badge variant="secondary" className="text-xs">
                  {table.column_count}
                </Badge>
              </button>
            ))
          )}
        </div>
      </ScrollArea>

      <div className="p-2 border-t">
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={onRefresh}
          data-testid="button-refresh-tables"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>
    </div>
  );
}
