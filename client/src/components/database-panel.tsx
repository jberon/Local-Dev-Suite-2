import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table2, Play, Columns, Info } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { TableInfo, TableSchema, TableDataResponse, QueryResult, DatabaseStats } from "@/components/database/types";
import { TableSidebar } from "@/components/database/table-sidebar";
import { SchemaTab } from "@/components/database/schema-tab";
import { DataTab } from "@/components/database/data-tab";
import { InfoTab } from "@/components/database/info-tab";
import { QueryConsole } from "@/components/database/query-console";

export function DatabasePanel() {
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("tables");
  const [queryText, setQueryText] = useState("SELECT * FROM projects LIMIT 10;");
  const [dataPage, setDataPage] = useState(0);
  const [pageSize] = useState(50);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: tables, isLoading: tablesLoading, refetch: refetchTables } = useQuery<{ tables: TableInfo[] }>({
    queryKey: ["/api/database/tables"],
  });

  const { data: stats, isLoading: statsLoading } = useQuery<DatabaseStats>({
    queryKey: ["/api/database/stats"],
  });

  const { data: tableSchema, isLoading: schemaLoading } = useQuery<TableSchema>({
    queryKey: ["/api/database/tables", selectedTable, "schema"],
    enabled: !!selectedTable,
  });

  const { data: tableData, isLoading: dataLoading } = useQuery<TableDataResponse>({
    queryKey: ["/api/database/tables", selectedTable, "data", { limit: pageSize, offset: dataPage * pageSize }],
    enabled: !!selectedTable && activeTab === "data",
  });

  const queryMutation = useMutation({
    mutationFn: async (query: string) => {
      const response = await apiRequest("POST", "/api/database/query", { query });
      return response.json() as Promise<QueryResult>;
    },
  });

  const filteredTables = tables?.tables.filter(t =>
    t.table_name.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  const handleRunQuery = () => {
    if (queryText.trim()) {
      queryMutation.mutate(queryText);
    }
  };

  const handleSelectTable = (tableName: string) => {
    setSelectedTable(tableName);
    setDataPage(0);
  };

  return (
    <div className="flex h-full" data-testid="database-panel">
      <TableSidebar
        tables={filteredTables}
        tablesLoading={tablesLoading}
        stats={stats}
        statsLoading={statsLoading}
        selectedTable={selectedTable}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectTable={handleSelectTable}
        onRefresh={() => refetchTables()}
      />

      <div className="flex-1 flex flex-col">
        {selectedTable ? (
          <>
            <div className="p-3 border-b flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Table2 className="w-5 h-5 text-muted-foreground" />
                <span className="font-medium">{selectedTable}</span>
                {tableData && (
                  <Badge variant="outline">{tableData.total} rows</Badge>
                )}
              </div>
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList>
                  <TabsTrigger value="data" data-testid="tab-data">
                    <Table2 className="w-4 h-4 mr-1" />
                    Data
                  </TabsTrigger>
                  <TabsTrigger value="schema" data-testid="tab-schema">
                    <Columns className="w-4 h-4 mr-1" />
                    Schema
                  </TabsTrigger>
                  <TabsTrigger value="info" data-testid="tab-info">
                    <Info className="w-4 h-4 mr-1" />
                    Info
                  </TabsTrigger>
                  <TabsTrigger value="query" data-testid="tab-query">
                    <Play className="w-4 h-4 mr-1" />
                    Query
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div className="flex-1 overflow-hidden">
              {activeTab === "data" && (
                <DataTab
                  tableData={tableData}
                  dataLoading={dataLoading}
                  dataPage={dataPage}
                  pageSize={pageSize}
                  onPageChange={setDataPage}
                />
              )}

              {activeTab === "schema" && (
                <SchemaTab
                  tableSchema={tableSchema}
                  schemaLoading={schemaLoading}
                />
              )}

              {activeTab === "info" && (
                <InfoTab
                  stats={stats}
                  statsLoading={statsLoading}
                  selectedTable={selectedTable}
                />
              )}

              {activeTab === "query" && (
                <QueryConsole
                  queryText={queryText}
                  onQueryTextChange={setQueryText}
                  onRunQuery={handleRunQuery}
                  isPending={queryMutation.isPending}
                  error={queryMutation.error}
                  data={queryMutation.data}
                  inputTestId="input-query-tab"
                  buttonTestId="button-run-query-tab"
                />
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col">
            <div className="p-3 border-b">
              <span className="font-medium">Query Console</span>
            </div>
            <QueryConsole
              queryText={queryText}
              onQueryTextChange={setQueryText}
              onRunQuery={handleRunQuery}
              isPending={queryMutation.isPending}
              error={queryMutation.error}
              data={queryMutation.data}
              showEmptyIcon
            />
          </div>
        )}
      </div>
    </div>
  );
}
