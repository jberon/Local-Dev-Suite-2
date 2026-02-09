import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Terminal } from "lucide-react";
import type { ConsoleLog } from "../console-panel";

interface ConsoleTabContentProps {
  consoleLogs: ConsoleLog[];
  onClear: () => void;
}

export function ConsoleTabContent({ consoleLogs, onClear }: ConsoleTabContentProps) {
  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4" />
          <span className="font-medium">Console Output</span>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={onClear}
          data-testid="button-clear-console"
        >
          Clear
        </Button>
      </div>
      <ScrollArea className="flex-1 bg-muted/30">
        {consoleLogs.length > 0 ? (
          <div className="p-2 font-mono text-xs space-y-1">
            {consoleLogs.map((log, i) => (
              <div
                key={i}
                className={`px-2 py-1 rounded ${
                  log.type === 'error' ? 'bg-red-500/10 text-red-500' :
                  log.type === 'warn' ? 'bg-yellow-500/10 text-yellow-600' :
                  log.type === 'info' ? 'bg-blue-500/10 text-blue-500' :
                  'text-foreground'
                }`}
              >
                <span className="text-muted-foreground mr-2">[{log.timestamp}]</span>
                {log.message}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
            <Terminal className="h-8 w-8 mb-2" />
            <p className="text-sm">No console output yet</p>
            <p className="text-xs">Run your app to see logs here</p>
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
