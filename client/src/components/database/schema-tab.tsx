import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Key, Columns } from "lucide-react";
import type { TableSchema } from "./types";

interface SchemaTabProps {
  tableSchema: TableSchema | undefined;
  schemaLoading: boolean;
}

export function SchemaTab({ tableSchema, schemaLoading }: SchemaTabProps) {
  return (
    <ScrollArea className="h-full p-4">
      {schemaLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Columns className="w-4 h-4" />
                Columns ({tableSchema?.columns.length || 0})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Nullable</TableHead>
                    <TableHead>Default</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tableSchema?.columns.map((col) => (
                    <TableRow key={col.column_name}>
                      <TableCell className="font-mono text-sm">
                        {col.column_name}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {col.data_type}
                          {col.character_maximum_length && `(${col.character_maximum_length})`}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={col.is_nullable === "YES" ? "secondary" : "default"}>
                          {col.is_nullable === "YES" ? "nullable" : "required"}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {col.column_default || "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Key className="w-4 h-4" />
                Constraints ({tableSchema?.constraints.length || 0})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Column</TableHead>
                    <TableHead>References</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tableSchema?.constraints.map((c, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-mono text-sm">
                        {c.constraint_name}
                      </TableCell>
                      <TableCell>
                        <Badge variant={
                          c.constraint_type === "PRIMARY KEY" ? "default" :
                          c.constraint_type === "FOREIGN KEY" ? "secondary" : "outline"
                        }>
                          {c.constraint_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {c.column_name}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {c.foreign_table_name ? `${c.foreign_table_name}.${c.foreign_column_name}` : "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-sm">
                Indexes ({tableSchema?.indexes.length || 0})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {tableSchema?.indexes.map((idx) => (
                <div key={idx.indexname} className="mb-2 last:mb-0">
                  <div className="font-mono text-sm">{idx.indexname}</div>
                  <div className="text-xs text-muted-foreground font-mono mt-1">
                    {idx.indexdef}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </ScrollArea>
  );
}
