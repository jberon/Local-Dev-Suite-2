import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  TrendingUp,
  TrendingDown,
  Clock,
  Zap,
  CheckCircle2,
  XCircle,
  Activity,
} from "lucide-react";
import type { AnalyticsOverview } from "@shared/schema";

export interface QuickStatsGridProps {
  overview: AnalyticsOverview | undefined;
  overviewLoading: boolean;
  selectedMetric: string | null;
  onMetricSelect: (metric: string | null) => void;
}

export function QuickStatsGrid({ overview, overviewLoading, selectedMetric, onMetricSelect }: QuickStatsGridProps) {
  if (overviewLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardHeader className="pb-2">
              <div className="h-4 bg-muted rounded w-1/2" />
            </CardHeader>
            <CardContent>
              <div className="h-8 bg-muted rounded w-1/3" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!overview) return null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <Card
        className={`cursor-pointer hover-elevate ${selectedMetric === 'generations' ? 'ring-2 ring-primary' : ''}`}
        onClick={() => onMetricSelect(selectedMetric === 'generations' ? null : 'generations')}
        data-testid="metric-total-generations"
      >
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
          <CardTitle className="text-sm font-medium">Total Generations</CardTitle>
          <Zap className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">{overview.totalGenerations}</div>
          <p className="text-xs text-muted-foreground">Last 30 days</p>
        </CardContent>
      </Card>

      <Card
        className={`cursor-pointer hover-elevate ${selectedMetric === 'success' ? 'ring-2 ring-primary' : ''}`}
        onClick={() => onMetricSelect(selectedMetric === 'success' ? null : 'success')}
        data-testid="metric-success-rate"
      >
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
          <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
          {overview.successRate >= 80 ? (
            <TrendingUp className="h-4 w-4 text-green-500" />
          ) : (
            <TrendingDown className="h-4 w-4 text-red-500" />
          )}
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">{overview.successRate.toFixed(1)}%</div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 text-green-500" />
              {overview.successfulGenerations}
            </span>
            <span className="flex items-center gap-1">
              <XCircle className="h-3 w-3 text-red-500" />
              {overview.failedGenerations}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card
        className={`cursor-pointer hover-elevate ${selectedMetric === 'time' ? 'ring-2 ring-primary' : ''}`}
        onClick={() => onMetricSelect(selectedMetric === 'time' ? null : 'time')}
        data-testid="metric-avg-time"
      >
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
          <CardTitle className="text-sm font-medium">Avg. Generation Time</CardTitle>
          <Clock className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">
            {(overview.averageGenerationTime / 1000).toFixed(1)}s
          </div>
          <p className="text-xs text-muted-foreground">Per generation</p>
        </CardContent>
      </Card>

      <Card
        className={`cursor-pointer hover-elevate ${selectedMetric === 'activity' ? 'ring-2 ring-primary' : ''}`}
        onClick={() => onMetricSelect(selectedMetric === 'activity' ? null : 'activity')}
        data-testid="metric-activity"
      >
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
          <CardTitle className="text-sm font-medium">Today's Activity</CardTitle>
          <Activity className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">
            {overview.recentTrends[overview.recentTrends.length - 1]?.generations || 0}
          </div>
          <p className="text-xs text-muted-foreground">Generations today</p>
        </CardContent>
      </Card>
    </div>
  );
}
