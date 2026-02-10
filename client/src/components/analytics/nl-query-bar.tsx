import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Search,
  Loader2,
  MessageSquare,
} from "lucide-react";
import type { AnalyticsOverview, AnalyticsEvent, LLMSettings } from "@shared/schema";

interface QueryResult {
  answer: string;
  data?: any;
  visualization?: "bar" | "line" | "pie" | "number" | "list";
}

export interface NaturalLanguageQueryBarProps {
  overview: AnalyticsOverview | undefined;
  events: AnalyticsEvent[];
  settings: LLMSettings;
}

function processQueryLocally(query: string, data: AnalyticsOverview | undefined, allEvents: AnalyticsEvent[]): QueryResult {
  const q = query.toLowerCase();

  if (!data) {
    return { answer: "No analytics data available yet. Start generating apps to see insights.", visualization: "number" };
  }

  if (q.includes("success") && q.includes("rate")) {
    return {
      answer: `Your success rate is ${data.successRate.toFixed(1)}%. Out of ${data.totalGenerations} total generations, ${data.successfulGenerations} were successful and ${data.failedGenerations} failed.`,
      data: { successRate: data.successRate, successful: data.successfulGenerations, failed: data.failedGenerations },
      visualization: "number"
    };
  }

  if (q.includes("total") || q.includes("how many") || q.includes("count")) {
    return {
      answer: `You have ${data.totalGenerations} total generations in the last 30 days. ${data.successfulGenerations} successful, ${data.failedGenerations} failed.`,
      data: { total: data.totalGenerations },
      visualization: "number"
    };
  }

  if (q.includes("template") || q.includes("popular")) {
    const templates = Object.entries(data.templateUsage).sort(([,a], [,b]) => b - a);
    if (templates.length === 0) {
      return { answer: "No template usage data available yet.", visualization: "list" };
    }
    const topTemplate = templates[0];
    return {
      answer: `The most popular template is "${topTemplate[0]}" with ${topTemplate[1]} uses. Here's the full breakdown:`,
      data: data.templateUsage,
      visualization: "bar"
    };
  }

  if (q.includes("time") || q.includes("fast") || q.includes("slow") || q.includes("duration")) {
    return {
      answer: `Average generation time is ${(data.averageGenerationTime / 1000).toFixed(1)} seconds per generation.`,
      data: { avgTime: data.averageGenerationTime },
      visualization: "number"
    };
  }

  if (q.includes("trend") || q.includes("week") || q.includes("day")) {
    const totalThisWeek = data.recentTrends.reduce((sum, day) => sum + day.generations, 0);
    const avgPerDay = (totalThisWeek / 7).toFixed(1);
    return {
      answer: `In the last 7 days, you had ${totalThisWeek} generations (average ${avgPerDay} per day).`,
      data: data.recentTrends,
      visualization: "bar"
    };
  }

  if (q.includes("error") || q.includes("fail") || q.includes("problem")) {
    const errorEvents = allEvents.filter(e => e.type === "generation_failed" || e.type === "error_occurred");
    if (errorEvents.length === 0) {
      return { answer: "Great news! No errors recorded in your recent history.", visualization: "number" };
    }
    const errorTypes: Record<string, number> = {};
    errorEvents.forEach(e => {
      const type = e.data?.errorType || "unknown";
      errorTypes[type] = (errorTypes[type] || 0) + 1;
    });
    return {
      answer: `Found ${errorEvents.length} errors. Here's the breakdown by type:`,
      data: errorTypes,
      visualization: "bar"
    };
  }

  return {
    answer: `Based on your data: ${data.totalGenerations} total generations with ${data.successRate.toFixed(1)}% success rate. Average time: ${(data.averageGenerationTime / 1000).toFixed(1)}s. Try asking about success rates, templates, trends, or errors.`,
    visualization: "number"
  };
}

export function NaturalLanguageQueryBar({ overview, events, settings }: NaturalLanguageQueryBarProps) {
  const [nlQuery, setNlQuery] = useState("");
  const [queryResult, setQueryResult] = useState<QueryResult | null>(null);
  const [isQuerying, setIsQuerying] = useState(false);

  const handleNLQuery = async () => {
    if (!nlQuery.trim()) return;

    setIsQuerying(true);
    try {
      const response = await fetch("/api/analytics/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: nlQuery, settings }),
      });

      if (response.ok) {
        const result = await response.json();
        setQueryResult(result);
      } else {
        const localResult = processQueryLocally(nlQuery, overview, events);
        setQueryResult(localResult);
      }
    } catch (error) {
      const localResult = processQueryLocally(nlQuery, overview, events);
      setQueryResult(localResult);
    } finally {
      setIsQuerying(false);
    }
  };

  return (
    <Card className="mb-6 border-primary/20 bg-gradient-to-r from-primary/5 to-transparent">
      <CardContent className="pt-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-primary" />
          <span className="font-medium">Ask anything about your data</span>
        </div>
        <div className="flex gap-2 mt-3">
          <Input
            placeholder="e.g., 'What's my success rate?' or 'Show me the most popular templates'"
            value={nlQuery}
            onChange={(e) => setNlQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleNLQuery()}
            className="flex-1"
            data-testid="input-nl-query"
          />
          <Button
            onClick={handleNLQuery}
            disabled={isQuerying || !nlQuery.trim()}
            data-testid="button-query"
          >
            {isQuerying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
          </Button>
        </div>
        <div className="flex gap-2 mt-2 flex-wrap">
          {["What's my success rate?", "Show trends", "Most popular template", "Any errors?"].map((suggestion) => (
            <Button
              key={suggestion}
              variant="ghost"
              size="sm"
              onClick={() => {
                setNlQuery(suggestion);
                setTimeout(handleNLQuery, 100);
              }}
              data-testid={`suggestion-${suggestion.replace(/\s+/g, '-').toLowerCase()}`}
            >
              {suggestion}
            </Button>
          ))}
        </div>

        {queryResult && (
          <div className="mt-4 p-4 bg-background rounded-lg border">
            <p className="text-sm">{queryResult.answer}</p>
            {queryResult.data && queryResult.visualization === "bar" && (
              <div className="mt-3 space-y-2">
                {Object.entries(queryResult.data as Record<string, number>)
                  .sort(([,a], [,b]) => b - a)
                  .slice(0, 5)
                  .map(([key, value]) => {
                    const max = Math.max(...Object.values(queryResult.data as Record<string, number>));
                    return (
                      <div key={key} className="space-y-1">
                        <div className="flex justify-between gap-2 text-xs">
                          <span className="capitalize">{key.replace(/_/g, " ")}</span>
                          <span>{value}</span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary transition-all"
                            style={{ width: `${(value / max) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
