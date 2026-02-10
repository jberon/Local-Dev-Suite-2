import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import type { DatabaseStats } from "./types";

interface InfoTabProps {
  stats: DatabaseStats | undefined;
  statsLoading: boolean;
  selectedTable: string;
}

export function InfoTab({ stats, statsLoading, selectedTable }: InfoTabProps) {
  const tableStats = stats?.tables.find(t => t.table_name === selectedTable);

  return (
    <ScrollArea className="h-full p-4">
      {statsLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Table Statistics</CardTitle>
          </CardHeader>
          <CardContent>
            {!tableStats ? (
              <div className="text-muted-foreground">No statistics available</div>
            ) : (
              <dl className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-sm text-muted-foreground">Row Count</dt>
                  <dd className="text-lg font-medium">{tableStats.row_count.toLocaleString()}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Dead Rows</dt>
                  <dd className="text-lg font-medium">{tableStats.dead_rows.toLocaleString()}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Last Vacuum</dt>
                  <dd className="text-sm font-medium">
                    {tableStats.last_vacuum ? new Date(tableStats.last_vacuum).toLocaleString() : "Never"}
                  </dd>
                </div>
              </dl>
            )}
          </CardContent>
        </Card>
      )}
    </ScrollArea>
  );
}
