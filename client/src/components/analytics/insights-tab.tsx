import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  BarChart3,
  TrendingUp,
  Lightbulb,
  AlertTriangle,
  Sparkles,
  RefreshCw,
  Target,
  Loader2,
} from "lucide-react";
import type { AnalyticsOverview, Insight } from "@shared/schema";

export interface InsightsTabProps {
  insights: Insight[];
  insightsLoading: boolean;
  overview: AnalyticsOverview | undefined;
  isGenerating: boolean;
  onGenerateInsights: () => void;
}

function getInsightIcon(type: string) {
  switch (type) {
    case "pattern": return <BarChart3 className="h-4 w-4" />;
    case "recommendation": return <Lightbulb className="h-4 w-4" />;
    case "trend": return <TrendingUp className="h-4 w-4" />;
    case "warning": return <AlertTriangle className="h-4 w-4" />;
    default: return <Sparkles className="h-4 w-4" />;
  }
}

function getPriorityColor(priority: string) {
  switch (priority) {
    case "high": return "destructive" as const;
    case "medium": return "default" as const;
    case "low": return "secondary" as const;
    default: return "outline" as const;
  }
}

export function InsightsTab({ insights, insightsLoading, overview, isGenerating, onGenerateInsights }: InsightsTabProps) {
  return (
    <>
      {isGenerating && (
        <Card className="border-primary/20">
          <CardContent className="py-6 flex items-center justify-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span>Analyzing your data with AI...</span>
          </CardContent>
        </Card>
      )}

      {insightsLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader>
                <div className="h-5 bg-muted rounded w-1/3" />
              </CardHeader>
              <CardContent>
                <div className="h-4 bg-muted rounded w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : insights.length > 0 ? (
        <ScrollArea className="h-[600px] pr-4">
          <div className="space-y-4">
            {insights.map((insight) => (
              <Card key={insight.id} data-testid={`insight-${insight.id}`}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-2">
                      {getInsightIcon(insight.type)}
                      <CardTitle className="text-base">{insight.title}</CardTitle>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={getPriorityColor(insight.priority)}>
                        {insight.priority}
                      </Badge>
                      <Badge variant="outline" className="capitalize">
                        {insight.type}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{insight.description}</p>
                  {insight.actionable && (
                    <div className="mt-3 flex items-center gap-2 text-sm text-primary">
                      <Target className="h-4 w-4" />
                      <span>Actionable recommendation</span>
                    </div>
                  )}
                  <div className="mt-2 text-xs text-muted-foreground">
                    Generated {new Date(insight.generatedAt).toLocaleDateString()}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </ScrollArea>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Lightbulb className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Generating Insights...</h3>
            <p className="text-muted-foreground mb-4">
              {overview && overview.totalGenerations > 0 
                ? "AI is analyzing your usage patterns. This requires a connection to LM Studio."
                : "Start generating apps to see AI-powered insights about your usage."}
            </p>
            {overview && overview.totalGenerations > 0 && (
              <Button
                onClick={onGenerateInsights}
                disabled={isGenerating}
                data-testid="button-generate-insights"
              >
                {isGenerating ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 mr-2" />
                )}
                Retry Insights Generation
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
