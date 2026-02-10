import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { TableDataResponse } from "./types";
import { renderDataValue } from "./types";

interface DataTabProps {
  tableData: TableDataResponse | undefined;
  dataLoading: boolean;
  dataPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export function DataTab({ tableData, dataLoading, dataPage, pageSize, onPageChange }: DataTabProps) {
  return (
    <div className="h-full flex flex-col">
      <ScrollArea className="flex-1">
        {dataLoading ? (
          <div className="p-4">
            <Skeleton className="h-64 w-full" />
          </div>
        ) : tableData?.data.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                {Object.keys(tableData.data[0] || {}).map((col) => (
                  <TableHead key={col} className="whitespace-nowrap">
                    {col}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {tableData.data.map((row, i) => (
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
            No data found in this table
          </div>
        )}
      </ScrollArea>

      {tableData && tableData.total > pageSize && (
        <div className="p-2 border-t flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            Showing {dataPage * pageSize + 1}-{Math.min((dataPage + 1) * pageSize, tableData.total)} of {tableData.total}
          </div>
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange(Math.max(0, dataPage - 1))}
              disabled={dataPage === 0}
              data-testid="button-prev-page"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange(dataPage + 1)}
              disabled={(dataPage + 1) * pageSize >= tableData.total}
              data-testid="button-next-page"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
