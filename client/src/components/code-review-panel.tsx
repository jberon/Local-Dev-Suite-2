import { useState, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Shield, AlertTriangle, Lightbulb, ThumbsUp,
  Play, Loader2, ChevronDown, ChevronUp,
  Wrench, CheckCircle, XCircle, Trophy,
  Bug, Lock, Zap, Eye, Code, Layers, Palette, AlertCircle,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { CodeReview, ReviewFinding } from "@shared/schema";

const severityConfig = {
  critical: { color: "text-red-500 dark:text-red-400", bg: "bg-red-500/10", icon: XCircle, label: "Critical" },
  warning: { color: "text-yellow-500 dark:text-yellow-400", bg: "bg-yellow-500/10", icon: AlertTriangle, label: "Warning" },
  suggestion: { color: "text-blue-500 dark:text-blue-400", bg: "bg-blue-500/10", icon: Lightbulb, label: "Suggestion" },
  praise: { color: "text-green-500 dark:text-green-400", bg: "bg-green-500/10", icon: ThumbsUp, label: "Good" },
} as const;

const categoryIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  "bug": Bug,
  "security": Lock,
  "performance": Zap,
  "accessibility": Eye,
  "best-practice": CheckCircle,
  "error-handling": AlertCircle,
  "style": Palette,
  "architecture": Layers,
};

interface CodeReviewPanelProps {
  projectId: string;
  hasCode: boolean;
  experienceLevel?: "beginner" | "intermediate" | "advanced";
}

export function CodeReviewPanel({ projectId, hasCode, experienceLevel = "intermediate" }: CodeReviewPanelProps) {
  const [expandedFinding, setExpandedFinding] = useState<string | null>(null);
  const [activeReview, setActiveReview] = useState<CodeReview | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const { toast } = useToast();

  const reviewsQuery = useQuery<CodeReview[]>({
    queryKey: ["/api/projects", projectId, "reviews"],
    enabled: !!projectId,
  });

  const startReview = useCallback(async () => {
    if (!projectId || isStreaming) return;

    setIsStreaming(true);
    setActiveReview(null);

    try {
      const response = await fetch(`/api/projects/${projectId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Failed to start review");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response stream");

      const decoder = new TextDecoder();
      let buffer = "";
      let currentEvent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("event: ")) {
            currentEvent = line.slice(7).trim();
            continue;
          }
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));

              if (currentEvent === "review_started" || (data.reviewId && data.provider && !data.findings)) {
                setActiveReview({
                  id: data.reviewId,
                  projectId,
                  status: "running",
                  provider: data.provider,
                  model: data.model || "",
                  findings: [],
                  summary: null,
                  score: null,
                  codeSnippetReviewed: null,
                  createdAt: Date.now(),
                  completedAt: null,
                  errorMessage: null,
                });
              } else if (currentEvent === "review_complete" || data.findings) {
                setActiveReview(data as CodeReview);
              } else if (currentEvent === "review_error" || data.error) {
                throw new Error(data.error || "Review failed");
              }

              currentEvent = "";
            } catch (parseErr) {
              if (parseErr instanceof Error && parseErr.message !== "Unexpected end of JSON input") {
                throw parseErr;
              }
            }
          }
        }
      }

      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "reviews"] });
    } catch (err) {
      toast({
        title: "Review Failed",
        description: err instanceof Error ? err.message : "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setIsStreaming(false);
    }
  }, [projectId, isStreaming, toast]);

  const autofixMutation = useMutation({
    mutationFn: async ({ reviewId, findingId }: { reviewId: string; findingId: string }) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/review/${reviewId}/autofix`, { findingId });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Fix Applied", description: "The code has been updated with the fix." });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
    },
    onError: (err: Error) => {
      toast({ title: "Auto-fix Failed", description: err.message, variant: "destructive" });
    },
  });

  const displayReview = activeReview || (reviewsQuery.data && reviewsQuery.data.length > 0 ? reviewsQuery.data[0] : null);

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-500 dark:text-green-400";
    if (score >= 60) return "text-yellow-500 dark:text-yellow-400";
    return "text-red-500 dark:text-red-400";
  };

  const getScoreLabel = (score: number) => {
    if (score >= 90) return "Excellent";
    if (score >= 80) return "Good";
    if (score >= 70) return "Decent";
    if (score >= 60) return "Needs Work";
    return "Significant Issues";
  };

  const criticalCount = displayReview?.findings.filter(f => f.severity === "critical").length ?? 0;
  const warningCount = displayReview?.findings.filter(f => f.severity === "warning").length ?? 0;
  const suggestionCount = displayReview?.findings.filter(f => f.severity === "suggestion").length ?? 0;

  if (experienceLevel === "beginner" && displayReview?.status === "completed" && displayReview.score !== null) {
    return (
      <Card className="p-4" data-testid="card-review-simple">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-3">
            <div className={`text-2xl font-bold ${getScoreColor(displayReview.score)}`} data-testid="text-review-score">
              {displayReview.score}/100
            </div>
            <div>
              <div className="font-medium" data-testid="text-review-label">{getScoreLabel(displayReview.score)}</div>
              <div className="text-sm text-muted-foreground">{displayReview.summary}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {criticalCount > 0 && (
              <Badge variant="destructive" data-testid="badge-critical-count">{criticalCount} critical</Badge>
            )}
            <Button size="sm" onClick={startReview} disabled={isStreaming || !hasCode} data-testid="button-review-again">
              {isStreaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Re-check
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-4" data-testid="container-code-review">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-muted-foreground" />
          <h3 className="font-semibold">AI Code Review</h3>
          {displayReview?.provider && (
            <Badge variant="outline" data-testid="badge-review-provider">
              {displayReview.provider === "replit" ? "Cloud AI" : displayReview.provider}
            </Badge>
          )}
        </div>
        <Button
          onClick={startReview}
          disabled={isStreaming || !hasCode}
          data-testid="button-start-review"
        >
          {isStreaming ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Reviewing...
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              {displayReview ? "Re-review" : "Review with Cloud AI"}
            </>
          )}
        </Button>
      </div>

      {!hasCode && !displayReview && (
        <Card className="p-6 text-center" data-testid="card-review-empty">
          <Code className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
          <p className="text-muted-foreground">Build an app first, then review it with a cloud AI model for bugs, security issues, and best practices.</p>
        </Card>
      )}

      {isStreaming && !displayReview?.findings.length && (
        <Card className="p-6" data-testid="card-review-loading">
          <div className="flex items-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            <div>
              <div className="font-medium">Analyzing your code...</div>
              <div className="text-sm text-muted-foreground">A cloud AI model is reviewing your app for bugs, security issues, and best practices.</div>
            </div>
          </div>
        </Card>
      )}

      {displayReview?.status === "failed" && (
        <Card className="p-4 border-destructive/50" data-testid="card-review-error">
          <div className="flex items-center gap-2 text-destructive">
            <XCircle className="w-5 h-5" />
            <span className="font-medium">Review failed</span>
          </div>
          <p className="text-sm text-muted-foreground mt-1">{displayReview.errorMessage}</p>
        </Card>
      )}

      {displayReview?.status === "completed" && (
        <>
          <Card className="p-4" data-testid="card-review-summary">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-4">
                {displayReview.score !== null && (
                  <div className="text-center">
                    <div className={`text-3xl font-bold ${getScoreColor(displayReview.score)}`} data-testid="text-review-score">
                      {displayReview.score}
                    </div>
                    <div className="text-xs text-muted-foreground">/ 100</div>
                  </div>
                )}
                <div>
                  {displayReview.score !== null && (
                    <div className="flex items-center gap-1 mb-1">
                      <Trophy className="w-4 h-4 text-muted-foreground" />
                      <span className="font-medium" data-testid="text-review-label">{getScoreLabel(displayReview.score)}</span>
                    </div>
                  )}
                  <p className="text-sm text-muted-foreground" data-testid="text-review-summary">{displayReview.summary}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {criticalCount > 0 && <Badge variant="destructive" data-testid="badge-critical-count">{criticalCount} critical</Badge>}
                {warningCount > 0 && <Badge variant="secondary" data-testid="badge-warning-count">{warningCount} warnings</Badge>}
                {suggestionCount > 0 && <Badge variant="outline" data-testid="badge-suggestion-count">{suggestionCount} suggestions</Badge>}
              </div>
            </div>
          </Card>

          <div className="space-y-2" data-testid="container-review-findings">
            {displayReview.findings.map((finding) => {
              const config = severityConfig[finding.severity];
              const SeverityIcon = config.icon;
              const CategoryIcon = categoryIcons[finding.category] || Code;
              const isExpanded = expandedFinding === finding.id;

              return (
                <Card key={finding.id} className="overflow-visible" data-testid={`card-finding-${finding.id}`}>
                  <button
                    className="w-full p-3 text-left flex items-center gap-3 hover-elevate rounded-md"
                    onClick={() => setExpandedFinding(isExpanded ? null : finding.id)}
                    data-testid={`button-toggle-finding-${finding.id}`}
                  >
                    <SeverityIcon className={`w-5 h-5 flex-shrink-0 ${config.color}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium truncate">{finding.title}</span>
                        <Badge variant="outline" className="text-xs">
                          <CategoryIcon className="w-3 h-3 mr-1" />
                          {finding.category}
                        </Badge>
                      </div>
                      {!isExpanded && (
                        <p className="text-sm text-muted-foreground truncate mt-0.5">{finding.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {finding.autoFixAvailable && (
                        <Badge variant="secondary" className="text-xs">
                          <Wrench className="w-3 h-3 mr-1" />
                          Auto-fix
                        </Badge>
                      )}
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-3 pb-3 pt-0 space-y-3 border-t">
                      <p className="text-sm mt-3">{finding.description}</p>

                      {finding.codeSnippet && (
                        <div>
                          <div className="text-xs font-medium text-muted-foreground mb-1">Code</div>
                          <pre className="text-xs bg-muted p-2 rounded-md overflow-x-auto" data-testid={`code-snippet-${finding.id}`}>
                            <code>{finding.codeSnippet}</code>
                          </pre>
                        </div>
                      )}

                      {finding.suggestion && (
                        <div>
                          <div className="text-xs font-medium text-muted-foreground mb-1">Suggested Fix</div>
                          <pre className="text-xs bg-muted p-2 rounded-md overflow-x-auto" data-testid={`code-suggestion-${finding.id}`}>
                            <code>{finding.suggestion}</code>
                          </pre>
                        </div>
                      )}

                      {finding.autoFixAvailable && displayReview && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={(e) => {
                            e.stopPropagation();
                            autofixMutation.mutate({ reviewId: displayReview.id, findingId: finding.id });
                          }}
                          disabled={autofixMutation.isPending}
                          data-testid={`button-autofix-${finding.id}`}
                        >
                          {autofixMutation.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Wrench className="w-4 h-4" />
                          )}
                          Apply Fix
                        </Button>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
