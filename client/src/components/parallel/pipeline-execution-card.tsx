import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Zap, Loader2, CheckCircle2, XCircle } from "lucide-react";
import type { ExecutionState } from "./types";
import { STREAM_TYPE_COLORS, formatDuration } from "./types";

interface PipelineExecutionCardProps {
  execState: ExecutionState;
}

export function PipelineExecutionCard({ execState }: PipelineExecutionCardProps) {
  return (
    <Card>
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Zap className="h-4 w-4 text-primary" />
          Pipeline Execution
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-0 space-y-3">
        <div className="grid grid-cols-3 gap-2 text-xs text-center">
          <div>
            <div className="font-bold" data-testid="text-speedup">{execState.speedup.toFixed(1)}x</div>
            <div className="text-muted-foreground">Speedup</div>
          </div>
          <div>
            <div className="font-bold">{formatDuration(execState.wallClockMs)}</div>
            <div className="text-muted-foreground">Wall Clock</div>
          </div>
          <div>
            <div className="font-bold">{formatDuration(execState.totalCpuMs)}</div>
            <div className="text-muted-foreground">CPU Time</div>
          </div>
        </div>

        {execState.activeStreams.length > 0 && (
          <div className="space-y-1">
            <div className="text-xs font-medium text-muted-foreground">Active Streams</div>
            {execState.activeStreams.map((stream) => (
              <div key={stream.id} className="flex items-center gap-2 text-xs p-1 rounded bg-muted/30">
                <Loader2 className={`h-3 w-3 animate-spin shrink-0 ${STREAM_TYPE_COLORS[stream.type]}`} />
                <span className="font-mono truncate flex-1">{stream.chunkTitle}</span>
                <Badge variant="outline" className="text-[10px]">
                  {stream.type}
                </Badge>
              </div>
            ))}
          </div>
        )}

        {execState.completedStreams.length > 0 && (
          <div className="space-y-1">
            <div className="text-xs font-medium text-muted-foreground">
              Completed ({execState.completedStreams.length})
            </div>
            {execState.completedStreams.slice(-5).map((stream) => (
              <div key={stream.id} className="flex items-center gap-2 text-xs p-1 rounded">
                {stream.status === "completed" ? (
                  <CheckCircle2 className="h-3 w-3 text-green-500 shrink-0" />
                ) : (
                  <XCircle className="h-3 w-3 text-red-500 shrink-0" />
                )}
                <span className="truncate flex-1 text-muted-foreground">{stream.chunkTitle}</span>
                {stream.tokensUsed > 0 && (
                  <span className="text-muted-foreground text-[10px]">{stream.tokensUsed}tk</span>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
