import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Check, AlertTriangle, ChevronDown, ChevronUp, Square, Server, FileText, Download } from "lucide-react";
import { useState } from "react";

type BuildPhase = "idle" | "writing" | "installing" | "building" | "running" | "error" | "stopped";

interface BuildStatusBarProps {
  status: BuildPhase;
  port: number | null;
  logs: string[];
  onStop: () => void;
}

const phaseConfig: Record<string, { icon: JSX.Element; label: string; color: string; bg: string }> = {
  writing: {
    icon: <FileText className="h-3.5 w-3.5 animate-pulse" />,
    label: "Writing files...",
    color: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-500/10 border-blue-500/30",
  },
  installing: {
    icon: <Download className="h-3.5 w-3.5 animate-bounce" />,
    label: "Installing dependencies...",
    color: "text-orange-600 dark:text-orange-400",
    bg: "bg-orange-500/10 border-orange-500/30",
  },
  building: {
    icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />,
    label: "Building...",
    color: "text-yellow-600 dark:text-yellow-400",
    bg: "bg-yellow-500/10 border-yellow-500/30",
  },
  running: {
    icon: <Check className="h-3.5 w-3.5" />,
    label: "Running",
    color: "text-green-600 dark:text-green-400",
    bg: "bg-green-500/10 border-green-500/30",
  },
  error: {
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
    label: "Build Error",
    color: "text-red-600 dark:text-red-400",
    bg: "bg-red-500/10 border-red-500/30",
  },
  stopped: {
    icon: <Square className="h-3.5 w-3.5" />,
    label: "Stopped",
    color: "text-muted-foreground",
    bg: "bg-muted/50 border-muted",
  },
};

const phaseOrder: BuildPhase[] = ["writing", "installing", "building", "running"];

export function BuildStatusBar({ status, port, logs, onStop }: BuildStatusBarProps) {
  const [expanded, setExpanded] = useState(false);

  if (status === "idle") return null;

  const config = phaseConfig[status] || phaseConfig.building;
  const displayLabel = status === "running" && port ? `Running on :${port}` : config.label;

  return (
    <div className={`border-t ${config.bg} transition-all duration-200`} data-testid="build-status-bar">
      <div className="flex items-center justify-between px-3 py-1.5">
        <div className="flex items-center gap-2">
          <Server className={`h-3.5 w-3.5 ${config.color}`} />
          <div className="flex items-center gap-1.5">
            {phaseOrder.map((phase, i) => {
              const phaseIdx = phaseOrder.indexOf(status as BuildPhase);
              const isActive = phase === status;
              const isComplete = phaseIdx > i;
              const isPending = phaseIdx < i;
              return (
                <div key={phase} className="flex items-center gap-1">
                  <div
                    className={`h-1.5 w-1.5 rounded-full transition-all ${
                      isActive ? `${config.color.replace('text-', 'bg-').split(' ')[0]} animate-pulse` :
                      isComplete ? "bg-green-500" :
                      isPending ? "bg-muted-foreground/30" : "bg-muted-foreground/30"
                    }`}
                  />
                  {i < phaseOrder.length - 1 && (
                    <div className={`w-3 h-px ${isComplete ? "bg-green-500" : "bg-muted-foreground/20"}`} />
                  )}
                </div>
              );
            })}
          </div>
          <Badge variant="outline" className={`text-xs px-1.5 py-0 gap-1 ${config.color}`} data-testid="badge-build-status">
            {config.icon}
            {displayLabel}
          </Badge>
        </div>
        <div className="flex items-center gap-1">
          {status === "running" && (
            <Button
              size="icon"
              variant="ghost"
              onClick={onStop}
              className="h-6 w-6"
              title="Stop dev server"
              data-testid="button-stop-server"
            >
              <Square className="h-3 w-3 text-red-500" />
            </Button>
          )}
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setExpanded(!expanded)}
            className="h-6 w-6"
            title={expanded ? "Collapse logs" : "Expand logs"}
            data-testid="button-toggle-build-logs"
          >
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </Button>
        </div>
      </div>
      {expanded && (
        <div className="border-t">
          <ScrollArea className="h-40 w-full bg-black/90 px-3 py-2">
            <pre className="text-xs text-green-400 font-mono whitespace-pre-wrap" data-testid="text-build-logs">
              {logs.slice(-100).join("\n") || "No logs yet..."}
            </pre>
          </ScrollArea>
        </div>
      )}
    </div>
  );
}
