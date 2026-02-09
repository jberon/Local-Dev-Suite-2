import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  CheckCircle2,
  XCircle,
  Timer,
  Zap,
  FileCode,
  TrendingUp,
  Layers,
  Lightbulb,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

interface MetricsData {
  summary: {
    totalJobs: number;
    totalCompleted: number;
    totalFailed: number;
    successRate: number;
    avgCompletionTimeMs: number;
    totalTokens: number;
    totalFiles: number;
  };
  modelUsage: Record<string, { total: number; completed: number; failed: number; avgTimeMs: number }>;
  complexityDistribution: { low: number; medium: number; high: number };
  recent: {
    last24h: number;
    hourlyThroughput: Array<{ hour: number; count: number }>;
  };
}

function formatDurationShort(ms: number): string {
  if (ms === 0) return "—";
  const totalSeconds = Math.floor(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${seconds}s`;
}

function formatNumber(n: number): string {
  return n.toLocaleString();
}

function formatModelName(model: string): string {
  if (model === "unknown") return "Unknown";
  const parts = model.split("/");
  const name = parts[parts.length - 1];
  if (name.length > 30) return name.slice(0, 27) + "...";
  return name;
}

function generateInsights(metrics: MetricsData): string[] {
  const insights: string[] = [];
  if (metrics.summary.successRate >= 90) {
    insights.push("High success rate — your prompts are working well with the current models.");
  } else if (metrics.summary.successRate < 50 && metrics.summary.totalJobs > 5) {
    insights.push("Low success rate detected. Consider simplifying prompts or switching models.");
  }
  if (metrics.summary.avgCompletionTimeMs > 120000) {
    insights.push("Average build time exceeds 2 minutes. Consider using lighter models for simple tasks.");
  }
  const modelCount = Object.keys(metrics.modelUsage).length;
  if (modelCount === 1 && metrics.summary.totalJobs > 10) {
    insights.push("Only one model used — try different models to find the best fit for each task type.");
  }
  if (metrics.complexityDistribution.high > metrics.complexityDistribution.low) {
    insights.push("Most tasks are high complexity. Breaking prompts into smaller steps may improve results.");
  }
  if (metrics.summary.totalJobs === 0) {
    insights.push("No agent runs yet. Launch an agent from the Agents tab to see metrics here.");
  }
  return insights;
}

function SummaryCards({ summary }: { summary: MetricsData["summary"] }) {
  const cards = [
    {
      label: "Total Jobs",
      value: formatNumber(summary.totalJobs),
      icon: Layers,
      testId: "metric-total-jobs",
    },
    {
      label: "Success Rate",
      value: `${summary.successRate}%`,
      icon: CheckCircle2,
      testId: "metric-success-rate",
      color: summary.successRate >= 80 ? "text-emerald-600 dark:text-emerald-400" : summary.successRate >= 50 ? "text-yellow-600 dark:text-yellow-400" : "text-red-600 dark:text-red-400",
    },
    {
      label: "Avg Time",
      value: formatDurationShort(summary.avgCompletionTimeMs),
      icon: Timer,
      testId: "metric-avg-time",
    },
    {
      label: "Total Credits",
      value: formatNumber(summary.totalTokens),
      icon: Zap,
      testId: "metric-total-tokens",
    },
    {
      label: "Files Generated",
      value: formatNumber(summary.totalFiles),
      icon: FileCode,
      testId: "metric-total-files",
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3" data-testid="metrics-summary-cards">
      {cards.map((card) => (
        <Card key={card.testId}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <card.icon className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">{card.label}</span>
            </div>
            <div className={`text-xl font-semibold ${card.color || "text-foreground"}`} data-testid={card.testId}>
              {card.value}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function ModelUsageTable({ modelUsage }: { modelUsage: MetricsData["modelUsage"] }) {
  const models = Object.entries(modelUsage).sort((a, b) => b[1].total - a[1].total);

  if (models.length === 0) return null;

  return (
    <Card data-testid="metrics-model-usage">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Model Usage</CardTitle>
        <Badge variant="secondary" className="text-[10px]">{models.length} models</Badge>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs">Model</TableHead>
              <TableHead className="text-xs text-right">Total</TableHead>
              <TableHead className="text-xs text-right">Completed</TableHead>
              <TableHead className="text-xs text-right">Failed</TableHead>
              <TableHead className="text-xs text-right">Avg Time</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {models.map(([model, stats]) => (
              <TableRow key={model} data-testid={`model-row-${model}`}>
                <TableCell className="text-xs font-medium">{formatModelName(model)}</TableCell>
                <TableCell className="text-xs text-right">{stats.total}</TableCell>
                <TableCell className="text-xs text-right text-emerald-600 dark:text-emerald-400">{stats.completed}</TableCell>
                <TableCell className="text-xs text-right text-red-500">{stats.failed}</TableCell>
                <TableCell className="text-xs text-right text-muted-foreground">{formatDurationShort(Math.round(stats.avgTimeMs))}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function ComplexityDistribution({ distribution }: { distribution: MetricsData["complexityDistribution"] }) {
  const total = distribution.low + distribution.medium + distribution.high;
  if (total === 0) return null;

  const buckets = [
    { label: "Low", value: distribution.low, color: "bg-emerald-500" },
    { label: "Medium", value: distribution.medium, color: "bg-yellow-500" },
    { label: "High", value: distribution.high, color: "bg-red-500" },
  ];

  const maxValue = Math.max(distribution.low, distribution.medium, distribution.high, 1);

  return (
    <Card data-testid="metrics-complexity-distribution">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Complexity Distribution</CardTitle>
        <Badge variant="secondary" className="text-[10px]">{total} jobs</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {buckets.map((bucket) => (
          <div key={bucket.label} className="flex items-center gap-3" data-testid={`complexity-${bucket.label.toLowerCase()}`}>
            <span className="text-xs text-muted-foreground w-14">{bucket.label}</span>
            <div className="flex-1 h-5 bg-muted rounded-md overflow-hidden">
              <div
                className={`h-full ${bucket.color} rounded-md transition-all duration-500`}
                style={{ width: `${(bucket.value / maxValue) * 100}%` }}
              />
            </div>
            <span className="text-xs font-medium w-8 text-right">{bucket.value}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function HourlyThroughputChart({ throughput }: { throughput: MetricsData["recent"]["hourlyThroughput"] }) {
  const maxCount = Math.max(...throughput.map(h => h.count), 1);
  const chartHeight = 120;
  const barWidth = 100 / throughput.length;
  const hasData = throughput.some(h => h.count > 0);

  return (
    <Card data-testid="metrics-hourly-throughput">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Hourly Speed (24h)</CardTitle>
        <Badge variant="secondary" className="text-[10px]">
          {throughput.reduce((s, h) => s + h.count, 0)} completions
        </Badge>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <div className="flex items-center justify-center h-[120px] text-xs text-muted-foreground">
            No completions in the last 24 hours
          </div>
        ) : (
          <div className="relative">
            <svg
              viewBox={`0 0 100 ${chartHeight}`}
              className="w-full"
              preserveAspectRatio="none"
              data-testid="throughput-chart-svg"
            >
              {throughput.map((entry, i) => {
                const barHeight = (entry.count / maxCount) * (chartHeight - 16);
                return (
                  <rect
                    key={i}
                    x={i * barWidth + barWidth * 0.15}
                    y={chartHeight - barHeight - 12}
                    width={barWidth * 0.7}
                    height={Math.max(barHeight, 0)}
                    rx={0.5}
                    className="fill-primary/60"
                    data-testid={`throughput-bar-${i}`}
                  >
                    <title>Hour {entry.hour}: {entry.count} completions</title>
                  </rect>
                );
              })}
            </svg>
            <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
              <span>24h ago</span>
              <span>12h ago</span>
              <span>Now</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function InsightsPanel({ metrics }: { metrics: MetricsData }) {
  const insights = useMemo(() => generateInsights(metrics), [metrics]);

  if (insights.length === 0) return null;

  return (
    <Card className="p-4 mt-4" data-testid="metrics-insights">
      <div className="flex items-center gap-2 mb-2">
        <Lightbulb className="h-4 w-4 text-muted-foreground" />
        <h3 className="font-medium text-sm text-foreground">Insights</h3>
      </div>
      <ul className="space-y-1.5">
        {insights.map((insight, i) => (
          <li key={i} className="text-sm text-muted-foreground flex items-start gap-2" data-testid={`text-insight-${i}`}>
            <span className="text-muted-foreground mt-1 shrink-0">{'•'}</span>
            <span>{insight}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function MetricsLoading() {
  return (
    <div className="space-y-4" data-testid="metrics-loading">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-4 space-y-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-6 w-12" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card><CardContent className="p-4"><Skeleton className="h-32 w-full" /></CardContent></Card>
        <Card><CardContent className="p-4"><Skeleton className="h-32 w-full" /></CardContent></Card>
      </div>
    </div>
  );
}

function MetricsEmpty() {
  return (
    <Card data-testid="metrics-empty-state">
      <CardContent className="flex flex-col items-center justify-center py-16 text-center">
        <BarChart3 className="h-12 w-12 text-muted-foreground/40 mb-4" />
        <h3 className="text-base font-medium text-foreground mb-1">No metrics data yet</h3>
        <p className="text-sm text-muted-foreground max-w-sm">
          Metrics will appear here once agents start processing jobs. Launch an agent to get started.
        </p>
      </CardContent>
    </Card>
  );
}

export function MetricsDashboard() {
  // Note: /api/v1/agent-queue/* is the preferred versioned path; /api/agent-queue/* is deprecated
  const { data: metrics, isLoading } = useQuery<MetricsData>({
    queryKey: ["/api/agent-queue/metrics"],
    refetchInterval: 30000,
  });

  if (isLoading) return <MetricsLoading />;

  if (!metrics || metrics.summary.totalJobs === 0) return <MetricsEmpty />;

  return (
    <div className="space-y-4" data-testid="metrics-dashboard">
      <div className="flex items-center gap-2 mb-1">
        <TrendingUp className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm text-muted-foreground">
          {formatNumber(metrics.recent.last24h)} jobs in the last 24 hours
        </span>
        {metrics.summary.totalFailed > 0 && (
          <Badge variant="secondary" className="text-[10px] gap-1">
            <XCircle className="h-3 w-3 text-red-500" />
            {metrics.summary.totalFailed} failed
          </Badge>
        )}
      </div>

      <SummaryCards summary={metrics.summary} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ModelUsageTable modelUsage={metrics.modelUsage} />
        <ComplexityDistribution distribution={metrics.complexityDistribution} />
      </div>

      <HourlyThroughputChart throughput={metrics.recent.hourlyThroughput} />

      <InsightsPanel metrics={metrics} />
    </div>
  );
}
