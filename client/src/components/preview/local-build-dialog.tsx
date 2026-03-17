import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Terminal, Loader2, ExternalLink, Square, FolderOpen, Hammer } from "lucide-react";

interface LocalBuildDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  localBuildStatus: "idle" | "writing" | "installing" | "building" | "running" | "error" | "stopped";
  localBuildPort: number | null;
  localBuildLogs: string[];
  localBuildPath: string | null;
  onStartBuild: () => void;
  onStopBuild: () => void;
}

export function LocalBuildDialog({
  open,
  onOpenChange,
  localBuildStatus,
  localBuildPort,
  localBuildLogs,
  localBuildPath,
  onStartBuild,
  onStopBuild,
}: LocalBuildDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Terminal className="h-5 w-5" />
            Local Build
            {localBuildStatus === "running" && localBuildPort && (
              <Badge variant="secondary" className="ml-2 gap-1 text-green-600">
                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                Running on :{localBuildPort}
              </Badge>
            )}
            {(localBuildStatus === "writing" || localBuildStatus === "installing" || localBuildStatus === "building") && (
              <Badge variant="secondary" className="ml-2 gap-1">
                <Loader2 className="h-3 w-3 animate-spin" />
                {localBuildStatus === "writing" ? "Writing files..." : localBuildStatus === "installing" ? "Installing..." : "Building..."}
              </Badge>
            )}
            {localBuildStatus === "error" && (
              <Badge variant="destructive" className="ml-2">Error</Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {localBuildPath && (
              <span className="flex items-center gap-1 font-mono text-xs">
                <FolderOpen className="h-3 w-3" />
                {localBuildPath}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="h-[400px] w-full rounded border bg-black p-4">
          <pre className="text-xs text-green-400 font-mono whitespace-pre-wrap">
            {localBuildLogs.join("\n") || "No logs yet..."}
          </pre>
        </ScrollArea>
        <DialogFooter className="gap-2">
          {localBuildStatus === "running" && localBuildPort && (
            <Button
              variant="outline"
              onClick={() => window.open(`http://localhost:${localBuildPort}`, "_blank")}
              className="gap-1"
            >
              <ExternalLink className="h-4 w-4" />
              Open localhost:{localBuildPort}
            </Button>
          )}
          {localBuildStatus === "running" && (
            <Button variant="destructive" onClick={onStopBuild} className="gap-1">
              <Square className="h-4 w-4" />
              Stop
            </Button>
          )}
          {!["building", "writing", "installing", "running"].includes(localBuildStatus) && (
            <Button onClick={onStartBuild} className="gap-1">
              <Hammer className="h-4 w-4" />
              Start Build
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
