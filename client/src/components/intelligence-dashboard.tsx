import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  Brain, 
  Shield, 
  AlertTriangle, 
  Lightbulb,
  TrendingUp,
  Activity,
  Zap,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Eye,
  Code,
  Target
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { IntelligenceStatus, AnalysisResult, LearningStats, IntelligenceDashboardProps } from "./intelligence/types";
import { GRADE_COLORS } from "./intelligence/types";
import {
  ServiceStatusCard,
  MetricsSection,
  IssueCard,
  ViolationCard,
  SecurityFindingCard,
  StatCard,
} from "./intelligence/cards";

export function IntelligenceDashboard({ projectId, code }: IntelligenceDashboardProps) {
  const [activeTab, setActiveTab] = useState("overview");
  const [analysisExpanded, setAnalysisExpanded] = useState(true);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: status, isLoading: statusLoading } = useQuery<IntelligenceStatus>({
    queryKey: ["/api/intelligence/status"]
  });

  const { data: learningStats } = useQuery<LearningStats>({
    queryKey: ["/api/intelligence/patterns/stats"]
  });

  const { data: thinkingMode } = useQuery<{ currentMode: string; config: { description: string }; available: string[] }>({
    queryKey: ["/api/intelligence/thinking/mode"]
  });

  const analyzeMutation = useMutation({
    mutationFn: async (codeToAnalyze: string) => {
      const response = await apiRequest("POST", "/api/intelligence/analyze", {
        code: codeToAnalyze,
        filePath: "App.tsx"
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Analysis Complete",
        description: "Code has been analyzed successfully"
      });
    }
  });

  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);

  useEffect(() => {
    if (code && code.length > 50) {
      analyzeMutation.mutate(code, {
        onSuccess: (data) => setAnalysisResult(data)
      });
    }
  }, [code]);

  const handleRefreshAnalysis = () => {
    if (code) {
      analyzeMutation.mutate(code, {
        onSuccess: (data) => setAnalysisResult(data)
      });
    }
  };

  if (statusLoading) {
    return (
      <Card className="w-full">
        <CardContent className="flex items-center justify-center p-8">
          <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-blue-500" />
            <CardTitle className="text-lg">Intelligence Dashboard</CardTitle>
            <Badge variant="outline" className="text-xs">v{status?.version}</Badge>
          </div>
          <Button 
            size="icon"
            variant="ghost" 
            onClick={handleRefreshAnalysis}
            disabled={!code || analyzeMutation.isPending}
            data-testid="button-refresh-analysis"
            aria-label="Refresh code analysis"
          >
            <RefreshCw className={`h-4 w-4 ${analyzeMutation.isPending ? "animate-spin" : ""}`} />
          </Button>
        </div>
        <CardDescription>AI-powered code analysis and learning insights</CardDescription>
      </CardHeader>

      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
            <TabsTrigger value="analysis" data-testid="tab-analysis">Analysis</TabsTrigger>
            <TabsTrigger value="security" data-testid="tab-security">Security</TabsTrigger>
            <TabsTrigger value="learning" data-testid="tab-learning">Learning</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-3">
              <ServiceStatusCard
                name="Enhanced Analysis"
                active={status?.services.enhancedAnalysis.active ?? false}
                icon={<Target className="h-4 w-4" />}
              />
              <ServiceStatusCard
                name="Feedback Learning"
                active={status?.services.feedbackLearning.active ?? false}
                icon={<Lightbulb className="h-4 w-4" />}
                detail={`${status?.services.feedbackLearning.patternsCount ?? 0} patterns`}
              />
              <ServiceStatusCard
                name="Extended Thinking"
                active={status?.services.extendedThinking.active ?? false}
                icon={<Brain className="h-4 w-4" />}
                detail={status?.services.extendedThinking.mode}
              />
              <ServiceStatusCard
                name="Smart Context"
                active={status?.services.smartContext.active ?? false}
                icon={<Activity className="h-4 w-4" />}
              />
            </div>

            {analysisResult && (
              <div className="mt-4 p-4 rounded-lg border bg-muted/30">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium">Code Quality Score</span>
                  <div className="flex items-center gap-2">
                    <span className={`text-2xl font-bold ${GRADE_COLORS[analysisResult.grade]}`}>
                      {analysisResult.grade}
                    </span>
                    <span className="text-muted-foreground text-sm">
                      ({analysisResult.score}/100)
                    </span>
                  </div>
                </div>
                <Progress value={analysisResult.score} className="h-2" />
              </div>
            )}
          </TabsContent>

          <TabsContent value="analysis" className="mt-4">
            {analysisResult ? (
              <ScrollArea className="h-[400px]">
                <div className="space-y-4">
                  <MetricsSection metrics={analysisResult.metrics} />
                  
                  <Collapsible open={analysisExpanded} onOpenChange={setAnalysisExpanded}>
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" className="w-full justify-between">
                        <span className="flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4" />
                          Issues ({analysisResult.issues.length})
                        </span>
                        {analysisExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="space-y-2 mt-2">
                        {analysisResult.issues.slice(0, 10).map((issue) => (
                          <IssueCard key={issue.id} issue={issue} />
                        ))}
                        {analysisResult.issues.length > 10 && (
                          <p className="text-sm text-muted-foreground text-center py-2">
                            +{analysisResult.issues.length - 10} more issues
                          </p>
                        )}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>

                  {analysisResult.bestPracticeViolations.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-medium flex items-center gap-2">
                        <Code className="h-4 w-4" />
                        Best Practice Violations
                      </h4>
                      {analysisResult.bestPracticeViolations.slice(0, 5).map((violation, i) => (
                        <ViolationCard key={i} violation={violation} />
                      ))}
                    </div>
                  )}

                  {analysisResult.suggestions.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-medium flex items-center gap-2">
                        <Lightbulb className="h-4 w-4" />
                        Suggestions
                      </h4>
                      <ul className="space-y-1">
                        {analysisResult.suggestions.map((suggestion, i) => (
                          <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                            <Zap className="h-3 w-3 mt-1 text-blue-500" />
                            {suggestion}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </ScrollArea>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Eye className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">
                  No code analyzed yet. Generate some code to see analysis results.
                </p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="security" className="mt-4">
            {analysisResult?.securityFindings && analysisResult.securityFindings.length > 0 ? (
              <ScrollArea className="h-[400px]">
                <div className="space-y-3">
                  {analysisResult.securityFindings.map((finding, i) => (
                    <SecurityFindingCard key={i} finding={finding} />
                  ))}
                </div>
              </ScrollArea>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Shield className="h-12 w-12 text-green-500/50 mb-4" />
                <p className="text-muted-foreground">
                  {analysisResult ? "No security issues found" : "Analyze code to check for security issues"}
                </p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="learning" className="mt-4">
            {learningStats ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <StatCard 
                    label="Total Feedback" 
                    value={learningStats.totalFeedback} 
                    icon={<Activity className="h-4 w-4" />}
                  />
                  <StatCard 
                    label="Learned Patterns" 
                    value={learningStats.learnedPatterns} 
                    icon={<Brain className="h-4 w-4" />}
                  />
                </div>

                <div className="p-4 rounded-lg border bg-muted/30">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Application Rate</span>
                    <span className="text-sm text-muted-foreground">
                      {Math.round(learningStats.applicationRate * 100)}%
                    </span>
                  </div>
                  <Progress value={learningStats.applicationRate * 100} className="h-2" />
                </div>

                {learningStats.topCategories.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">Top Categories</h4>
                    <div className="space-y-2">
                      {learningStats.topCategories.map((cat) => (
                        <div key={cat.category} className="flex items-center justify-between text-sm">
                          <span className="capitalize">{cat.category.replace('_', ' ')}</span>
                          <Badge variant="secondary">{cat.count}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {thinkingMode && (
                  <div className="p-4 rounded-lg border">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Thinking Mode</span>
                      <Badge variant="outline" className="capitalize">
                        {thinkingMode.currentMode}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {thinkingMode.config?.description}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <TrendingUp className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">
                  Learning stats will appear here as you use LocalForge
                </p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
