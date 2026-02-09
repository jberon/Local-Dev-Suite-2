import {
  CheckCircle2,
  XCircle,
  Timer,
  TrendingUp,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { CompletionChart } from "./completion-chart";
import type { AgentJob, QueueStats } from "@shared/agent-types";

function formatWithCommas(n: number): string {
  return n.toLocaleString();
}

function formatAvgTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${seconds}s`;
}

export interface StatsRowProps {
  queueStats: QueueStats;
  jobs: AgentJob[];
  formatDuration: (ms: number) => string;
}

export function StatsRow({ queueStats, jobs, formatDuration }: StatsRowProps) {
  const recentCompleted = jobs.filter(j => j.status === "completed" && j.completedAt);
  const now = Date.now();
  const oneHourAgo = now - 3600000;
  const twoHoursAgo = now - 7200000;
  const currentPeriod = recentCompleted.filter(j => j.completedAt! >= oneHourAgo).length;
  const previousPeriod = recentCompleted.filter(j => j.completedAt! >= twoHoursAgo && j.completedAt! < oneHourAgo).length;
  const hasTrend = previousPeriod > 0;
  const trendUp = currentPeriod > previousPeriod;
  const trendDown = currentPeriod < previousPeriod;

  return (
    <div className="flex items-center gap-4 mb-4 text-xs text-muted-foreground flex-wrap" data-testid="stats-row">
      <span className="flex items-center gap-1" data-testid="stat-throughput">
        <TrendingUp className="h-3 w-3" />
        {formatWithCommas(queueStats.throughputPerHour)}/hr
        {hasTrend && trendUp && <ArrowUp className="h-3 w-3 text-emerald-500" data-testid="icon-trend-up" />}
        {hasTrend && trendDown && <ArrowDown className="h-3 w-3 text-red-400" data-testid="icon-trend-down" />}
      </span>
      {queueStats.avgCompletionTimeMs > 0 && (
        <span className="flex items-center gap-1" data-testid="stat-avg-time">
          <Timer className="h-3 w-3" />
          avg {formatAvgTime(queueStats.avgCompletionTimeMs)}
        </span>
      )}
      <span className="flex items-center gap-1" data-testid="stat-completed">
        <CheckCircle2 className="h-3 w-3" />
        {formatWithCommas(queueStats.completedJobs)} completed
      </span>
      {queueStats.failedJobs > 0 && (
        <span className="flex items-center gap-1 text-red-400" data-testid="stat-failed">
          <XCircle className="h-3 w-3" />
          {formatWithCommas(queueStats.failedJobs)} failed
        </span>
      )}
      <CompletionChart jobs={jobs} />
    </div>
  );
}
