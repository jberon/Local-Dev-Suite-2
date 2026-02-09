import {
  Layers,
  CheckCircle2,
  Timer,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { PoolStats } from "@shared/agent-types";

export interface ModelPoolPanelProps {
  poolStats: PoolStats;
  formatModelName: (model: string | null) => string;
}

export function ModelPoolPanel({ poolStats, formatModelName }: ModelPoolPanelProps) {
  if (poolStats.models.length === 0) return null;

  const overallUtilization = poolStats.totalSlots > 0
    ? Math.round((poolStats.busySlots / poolStats.totalSlots) * 100) : 0;

  return (
    <div className="mb-4 space-y-3" data-testid="card-model-pool">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium text-foreground">Available Models</span>
          <Badge variant="secondary" className="text-[10px]">
            {poolStats.busySlots}/{poolStats.totalSlots} busy
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          {poolStats.throughput.tasksPerMinute > 0 && (
            <Badge variant="secondary" className="text-[10px] gap-1">
              <TrendingUp className="h-2.5 w-2.5" />
              {poolStats.throughput.tasksPerMinute}/min
            </Badge>
          )}
        </div>
      </div>

      <Card className="p-3">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs text-muted-foreground">Overall Utilization</span>
          <span className="text-xs font-medium text-foreground">{overallUtilization}%</span>
        </div>
        <Progress value={overallUtilization} className="h-2" />
        <div className="flex items-center gap-4 mt-2 text-[10px] text-muted-foreground">
          <span>{poolStats.availableSlots} available</span>
          <span>{poolStats.busySlots} active</span>
          {poolStats.throughput.tokensPerMinute > 0 && (
            <span>{poolStats.throughput.tokensPerMinute.toLocaleString()} credits/min</span>
          )}
        </div>
      </Card>

      <div className={`grid gap-2 ${poolStats.models.length > 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
        {poolStats.models.map((model, i) => {
          const utilization = model.totalSlots > 0
            ? Math.round((model.busySlots / model.totalSlots) * 100) : 0;
          return (
            <Card key={i} className="p-3" data-testid={`card-model-${i}`}>
              <div className="flex items-center gap-2 mb-2">
                <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  model.busySlots === model.totalSlots ? "bg-red-500" :
                  model.busySlots > 0 ? "bg-blue-500 animate-pulse" : "bg-emerald-500"
                }`} />
                <span className="text-xs font-medium text-foreground truncate flex-1">
                  {formatModelName(model.model)}
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-muted-foreground">Slots</span>
                  <span className="text-[10px] font-medium text-foreground">{model.busySlots}/{model.totalSlots}</span>
                </div>
                <Progress value={utilization} className="h-1" />
                <div className="flex items-center gap-3 text-[10px] text-muted-foreground flex-wrap">
                  {model.avgLatencyMs > 0 && (
                    <span className="flex items-center gap-0.5">
                      <Timer className="h-2.5 w-2.5" />
                      {(model.avgLatencyMs / 1000).toFixed(1)}s
                    </span>
                  )}
                  <span className="flex items-center gap-0.5">
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    {model.completedTasks}
                  </span>
                  <span className="text-[10px] truncate max-w-[80px]" title={model.endpoint}>
                    {model.endpoint.replace(/^https?:\/\//, "").split("/")[0]}
                  </span>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
