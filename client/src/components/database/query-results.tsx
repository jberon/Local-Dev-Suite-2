import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Database } from "lucide-react";
import type { QueryResult } from "./types";
import { renderDataValue } from "./types";

interface QueryResultsProps {
  isPending: boolean;
  error: Error | null;
  data: QueryResult | undefined;
  showEmptyIcon?: boolean;
}

export function QueryResults({ isPending, error, data, showEmptyIcon }: QueryResultsProps) {
  if (isPending) {
    return (
      <div className="p-4">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <Card className="border-destructive">
          <CardContent className="pt-4">
            <div className="text-sm text-destructive">
              {error instanceof Error ? error.message : "Query failed"}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (data) {
    return (
      <div className="h-full flex flex-col">
        <div className="p-2 border-b text-sm text-muted-foreground">
          {data.rowCount} rows returned in {data.duration}ms
        </div>
        <ScrollArea className="flex-1">
          {data.rows.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  {Object.keys(data.rows[0]).map((col) => (
                    <TableHead key={col} className="whitespace-nowrap">
                      {col}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((row, i) => (
                  <TableRow key={i}>
                    {Object.values(row).map((val, j) => (
                      <TableCell key={j} className="max-w-xs truncate font-mono text-xs">
                        {renderDataValue(val)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="p-8 text-center text-muted-foreground">
              Query returned no results
            </div>
          )}
        </ScrollArea>
      </div>
    );
  }

  return (
    <div className="p-8 text-center text-muted-foreground">
      {showEmptyIcon && <Database className="w-12 h-12 mx-auto mb-4 opacity-50" />}
      <div>{showEmptyIcon ? "Select a table to view data or run a query" : "Enter a query and click Run to see results"}</div>
    </div>
  );
}
