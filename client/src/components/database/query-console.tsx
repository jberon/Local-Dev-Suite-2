import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Play } from "lucide-react";
import type { QueryResult } from "./types";
import { QueryResults } from "./query-results";

interface QueryConsoleProps {
  queryText: string;
  onQueryTextChange: (text: string) => void;
  onRunQuery: () => void;
  isPending: boolean;
  error: Error | null;
  data: QueryResult | undefined;
  inputTestId?: string;
  buttonTestId?: string;
  showEmptyIcon?: boolean;
}

export function QueryConsole({
  queryText,
  onQueryTextChange,
  onRunQuery,
  isPending,
  error,
  data,
  inputTestId = "input-query",
  buttonTestId = "button-run-query",
  showEmptyIcon,
}: QueryConsoleProps) {
  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b">
        <Textarea
          value={queryText}
          onChange={(e) => onQueryTextChange(e.target.value)}
          placeholder="Enter SQL query..."
          className="font-mono text-sm min-h-[120px] resize-none"
          data-testid={inputTestId}
        />
        <div className="mt-2 flex items-center justify-between">
          <div className="text-xs text-muted-foreground">
            Only SELECT, EXPLAIN, and WITH queries are allowed{!showEmptyIcon && " (max 1000 rows)"}
          </div>
          <Button
            onClick={onRunQuery}
            disabled={isPending}
            data-testid={buttonTestId}
          >
            <Play className="w-4 h-4 mr-2" />
            Run Query
          </Button>
        </div>
      </div>
      <div className="flex-1 overflow-hidden">
        <QueryResults
          isPending={isPending}
          error={error}
          data={data}
          showEmptyIcon={showEmptyIcon}
        />
      </div>
    </div>
  );
}
