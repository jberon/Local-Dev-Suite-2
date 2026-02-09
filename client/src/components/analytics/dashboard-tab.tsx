import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import type { AnalyticsOverview } from "@shared/schema";

export interface DashboardTabProps {
  overview: AnalyticsOverview | undefined;
}

export function DashboardTab({ overview }: DashboardTabProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Template Usage */}
      <Card data-testid="card-template-usage">
        <CardHeader>
          <CardTitle className="text-base">Template Usage</CardTitle>
          <CardDescription>Which templates are most popular</CardDescription>
        </CardHeader>
        <CardContent>
          {overview && Object.keys(overview.templateUsage).length > 0 ? (
            <div className="space-y-3">
              {Object.entries(overview.templateUsage)
                .sort(([, a], [, b]) => b - a)
                .map(([template, count]) => {
                  const total = Object.values(overview.templateUsage).reduce((a, b) => a + b, 0);
                  const percentage = (count / total) * 100;
                  return (
                    <div key={template} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="capitalize">{template.replace(/_/g, " ")}</span>
                        <span className="text-muted-foreground">{count} ({percentage.toFixed(0)}%)</span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-primary transition-all"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No template usage data yet</p>
          )}
        </CardContent>
      </Card>

      {/* 7-Day Trend */}
      <Card data-testid="card-recent-trends">
        <CardHeader>
          <CardTitle className="text-base">7-Day Trend</CardTitle>
          <CardDescription>Generation activity over the past week</CardDescription>
        </CardHeader>
        <CardContent>
          {overview && (
            <div className="space-y-3">
              {overview.recentTrends.map((day) => {
                const maxGenerations = Math.max(...overview.recentTrends.map(d => d.generations), 1);
                const successRate = day.generations > 0 ? (day.successes / day.generations) * 100 : 0;
                return (
                  <div key={day.date} className="flex items-center gap-4">
                    <span className="text-sm text-muted-foreground w-20">
                      {new Date(day.date).toLocaleDateString("en-US", { 
                        weekday: "short", 
                        month: "short", 
                        day: "numeric" 
                      })}
                    </span>
                    <div className="flex-1">
                      <div className="h-6 bg-muted rounded overflow-hidden flex">
                        <div 
                          className="h-full bg-green-500 transition-all"
                          style={{ width: `${(day.successes / maxGenerations) * 100}%` }}
                        />
                        <div 
                          className="h-full bg-red-500 transition-all"
                          style={{ width: `${((day.generations - day.successes) / maxGenerations) * 100}%` }}
                        />
                      </div>
                    </div>
                    <div className="w-16 text-right">
                      <span className="text-sm font-medium">{day.generations}</span>
                      {day.generations > 0 && (
                        <span className="text-xs text-muted-foreground ml-1">
                          ({successRate.toFixed(0)}%)
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Performance Distribution */}
      <Card data-testid="card-performance">
        <CardHeader>
          <CardTitle className="text-base">Success vs Failure</CardTitle>
          <CardDescription>Overall generation outcomes</CardDescription>
        </CardHeader>
        <CardContent>
          {overview && overview.totalGenerations > 0 ? (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <div className="h-8 bg-muted rounded-full overflow-hidden flex">
                    <div 
                      className="h-full bg-green-500 flex items-center justify-center text-xs text-white font-medium"
                      style={{ width: `${overview.successRate}%` }}
                    >
                      {overview.successRate > 20 && `${overview.successRate.toFixed(0)}%`}
                    </div>
                    <div 
                      className="h-full bg-red-500 flex items-center justify-center text-xs text-white font-medium"
                      style={{ width: `${100 - overview.successRate}%` }}
                    >
                      {(100 - overview.successRate) > 20 && `${(100 - overview.successRate).toFixed(0)}%`}
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex justify-between gap-4 text-sm flex-wrap">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                  <span>Success: {overview.successfulGenerations}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <span>Failed: {overview.failedGenerations}</span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No generation data yet</p>
          )}
        </CardContent>
      </Card>

      {/* Generation Time Stats */}
      <Card data-testid="card-time-stats">
        <CardHeader>
          <CardTitle className="text-base">Generation Speed</CardTitle>
          <CardDescription>How fast are your generations</CardDescription>
        </CardHeader>
        <CardContent>
          {overview ? (
            <div className="space-y-4">
              <div className="text-center">
                <div className="text-4xl font-bold text-primary">
                  {(overview.averageGenerationTime / 1000).toFixed(1)}s
                </div>
                <p className="text-sm text-muted-foreground">Average time per generation</p>
              </div>
              <div className="grid grid-cols-3 gap-4 pt-4 border-t">
                <div className="text-center">
                  <div className="text-lg font-semibold text-green-500">
                    {overview.averageGenerationTime < 10000 ? "Fast" : overview.averageGenerationTime < 30000 ? "Normal" : "Slow"}
                  </div>
                  <p className="text-xs text-muted-foreground">Speed Rating</p>
                </div>
                <div className="text-center">
                  <div className="text-lg font-semibold">{overview.totalGenerations}</div>
                  <p className="text-xs text-muted-foreground">Total Runs</p>
                </div>
                <div className="text-center">
                  <div className="text-lg font-semibold">
                    {((overview.averageGenerationTime * overview.totalGenerations) / 60000).toFixed(1)}m
                  </div>
                  <p className="text-xs text-muted-foreground">Total Time</p>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No timing data yet</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
