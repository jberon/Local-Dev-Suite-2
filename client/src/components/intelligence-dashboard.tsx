import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { 
  Brain, 
  Lightbulb,
  TrendingUp,
  Activity,
  Zap,
  RefreshCw,
  MessageSquare,
  Shield,
  Sparkles,
  Wrench,
  BookOpen,
  ArrowRight,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { IntelligenceStatus, SmartSuggestion, ConversationMemory, PatternData, IntelligenceDashboardProps } from "./intelligence/types";

const featureIcons: Record<string, React.ReactNode> = {
  promptEnhancement: <Sparkles className="h-4 w-4" />,
  reviewLearning: <Shield className="h-4 w-4" />,
  conversationMemory: <MessageSquare className="h-4 w-4" />,
  smartSuggestions: <Lightbulb className="h-4 w-4" />,
  autoFix: <Wrench className="h-4 w-4" />,
};

const featureLabels: Record<string, string> = {
  promptEnhancement: "Prompt Enhancement",
  reviewLearning: "Review Learning",
  conversationMemory: "Conversation Memory",
  smartSuggestions: "Smart Suggestions",
  autoFix: "Auto-Fix Loop",
};

const priorityColors: Record<string, string> = {
  high: "text-red-500 dark:text-red-400",
  medium: "text-yellow-500 dark:text-yellow-400",
  low: "text-blue-500 dark:text-blue-400",
};

export function IntelligenceDashboard({ projectId, code }: IntelligenceDashboardProps) {
  const [activeTab, setActiveTab] = useState("overview");
  const { toast } = useToast();

  const { data: status, isLoading: statusLoading } = useQuery<IntelligenceStatus>({
    queryKey: ["/api/projects", projectId, "intelligence", "status"],
    enabled: !!projectId,
  });

  const { data: suggestionsData } = useQuery<{ suggestions: SmartSuggestion[] }>({
    queryKey: ["/api/projects", projectId, "intelligence", "suggestions"],
    enabled: !!projectId && !!code,
  });

  const { data: memoryData } = useQuery<{ memory: ConversationMemory | null }>({
    queryKey: ["/api/projects", projectId, "intelligence", "memory"],
    enabled: !!projectId,
  });

  const { data: patternsData } = useQuery<PatternData>({
    queryKey: ["/api/projects", projectId, "intelligence", "patterns"],
    enabled: !!projectId,
  });

  const learnMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/projects/${projectId}/intelligence/learn`);
      return response.json();
    },
    onSuccess: (data) => {
      toast({ title: "Learning Complete", description: `Learned ${data.summary.reviewPatternsLearned} review patterns, ${data.summary.keyDecisions} decisions tracked` });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "intelligence"] });
    },
    onError: () => {
      toast({ title: "Learning Failed", description: "Could not complete learning cycle", variant: "destructive" });
    },
  });

  if (statusLoading) {
    return (
      <Card className="w-full">
        <CardContent className="flex items-center justify-center p-8">
          <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const features = status?.features;
  const suggestions = suggestionsData?.suggestions || [];
  const memory = memoryData?.memory;
  const patterns = patternsData;

  const activeFeatureCount = features ? Object.values(features).filter(f => f.active).length : 0;

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-blue-500" />
            <CardTitle className="text-lg">Intelligence Dashboard</CardTitle>
            <Badge variant="outline" className="text-xs">{activeFeatureCount}/5 active</Badge>
          </div>
          <Button 
            size="icon"
            variant="ghost" 
            onClick={() => learnMutation.mutate()}
            disabled={learnMutation.isPending}
            data-testid="button-trigger-learn"
            aria-label="Trigger learning cycle"
          >
            <RefreshCw className={`h-4 w-4 ${learnMutation.isPending ? "animate-spin" : ""}`} />
          </Button>
        </div>
        <CardDescription>AI learns from your project to generate better code over time</CardDescription>
      </CardHeader>

      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview" data-testid="tab-intelligence-overview">Overview</TabsTrigger>
            <TabsTrigger value="suggestions" data-testid="tab-intelligence-suggestions">
              Suggestions
              {suggestions.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-xs">{suggestions.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="memory" data-testid="tab-intelligence-memory">Memory</TabsTrigger>
            <TabsTrigger value="patterns" data-testid="tab-intelligence-patterns">Patterns</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4 mt-4">
            <div className="grid grid-cols-1 gap-3">
              {features && Object.entries(features).map(([key, feature]) => (
                <div key={key} className="flex items-center gap-3 p-3 rounded-lg border bg-card">
                  <div className={`p-2 rounded-md ${feature.active ? "bg-green-500/10 text-green-500" : "bg-muted text-muted-foreground"}`}>
                    {featureIcons[key]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium">{featureLabels[key]}</div>
                    <div className="text-xs text-muted-foreground">{feature.description}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {key === "reviewLearning" && feature.patternsLearned !== undefined && feature.patternsLearned > 0 && (
                      <Badge variant="secondary" className="text-xs">{feature.patternsLearned} patterns</Badge>
                    )}
                    {key === "conversationMemory" && feature.keyDecisions !== undefined && feature.keyDecisions > 0 && (
                      <Badge variant="secondary" className="text-xs">{feature.keyDecisions} decisions</Badge>
                    )}
                    {feature.active ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : (
                      <Activity className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                </div>
              ))}
            </div>

            {status?.projectState && (
              <div className="grid grid-cols-3 gap-3 mt-4">
                <div className="p-3 rounded-lg border bg-muted/30 text-center">
                  <div className="text-2xl font-bold">{status.projectState.totalGenerations}</div>
                  <div className="text-xs text-muted-foreground">Generations</div>
                </div>
                <div className="p-3 rounded-lg border bg-muted/30 text-center">
                  <div className="text-2xl font-bold">{status.projectState.totalRefinements}</div>
                  <div className="text-xs text-muted-foreground">Refinements</div>
                </div>
                <div className="p-3 rounded-lg border bg-muted/30 text-center">
                  <div className="text-2xl font-bold">{status.projectState.featuresBuilt}</div>
                  <div className="text-xs text-muted-foreground">Features</div>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="suggestions" className="mt-4">
            {suggestions.length > 0 ? (
              <ScrollArea className="h-[400px]">
                <div className="space-y-3">
                  {suggestions.map((suggestion) => (
                    <div key={suggestion.id} className="p-4 rounded-lg border bg-card">
                      <div className="flex items-start gap-3">
                        <div className="p-2 rounded-md bg-blue-500/10 text-blue-500 shrink-0 mt-0.5">
                          <Lightbulb className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium">{suggestion.title}</span>
                            <Badge variant="outline" className="text-xs capitalize">{suggestion.type}</Badge>
                            <span className={`text-xs font-medium ${priorityColors[suggestion.priority]}`}>
                              {suggestion.priority}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">{suggestion.description}</p>
                          <div className="flex items-center gap-1 mt-2 text-xs text-blue-500 dark:text-blue-400">
                            <ArrowRight className="h-3 w-3" />
                            <span className="italic truncate">"{suggestion.prompt}"</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Lightbulb className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">
                  {code ? "No suggestions for the current code" : "Generate code to see smart suggestions"}
                </p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="memory" className="mt-4">
            {memory ? (
              <ScrollArea className="h-[400px]">
                <div className="space-y-4">
                  {memory.techStack.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium flex items-center gap-2 mb-2">
                        <Zap className="h-4 w-4" />
                        Detected Tech Stack
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {memory.techStack.map((tech, i) => (
                          <Badge key={i} variant="secondary" className="text-xs">{tech}</Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {memory.keyDecisions.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium flex items-center gap-2 mb-2">
                        <BookOpen className="h-4 w-4" />
                        Key Decisions ({memory.keyDecisions.length})
                      </h4>
                      <div className="space-y-2">
                        {memory.keyDecisions.map((decision, i) => (
                          <div key={i} className="text-sm text-muted-foreground p-2 rounded border bg-muted/30">
                            {decision}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {Object.keys(memory.userPreferences).length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium flex items-center gap-2 mb-2">
                        <Sparkles className="h-4 w-4" />
                        User Preferences
                      </h4>
                      <div className="space-y-1">
                        {Object.entries(memory.userPreferences).map(([key, value]) => (
                          <div key={key} className="flex items-center justify-between text-sm p-2 rounded border bg-muted/30">
                            <span className="text-muted-foreground capitalize">{key.replace(/_/g, ' ')}</span>
                            <span className="font-medium">{value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {memory.patterns.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium flex items-center gap-2 mb-2">
                        <Activity className="h-4 w-4" />
                        Detected Patterns
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {memory.patterns.map((pattern, i) => (
                          <Badge key={i} variant="outline" className="text-xs">{pattern}</Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {memory.errorsEncountered.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium flex items-center gap-2 mb-2">
                        <AlertTriangle className="h-4 w-4 text-yellow-500" />
                        Tracked Errors ({memory.errorsEncountered.length})
                      </h4>
                      <div className="space-y-2">
                        {memory.errorsEncountered.map((error, i) => (
                          <div key={i} className="text-sm text-muted-foreground p-2 rounded border bg-red-500/5">
                            {error}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <MessageSquare className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">
                  Conversation memory will build up as you chat with the AI
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={() => learnMutation.mutate()}
                  disabled={learnMutation.isPending}
                  data-testid="button-build-memory"
                >
                  {learnMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Brain className="h-4 w-4 mr-2" />}
                  Build Memory Now
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="patterns" className="mt-4">
            {patterns && (patterns.reviewPatterns.length > 0 || patterns.feedbackPatterns.length > 0) ? (
              <ScrollArea className="h-[400px]">
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg border bg-muted/30">
                      <div className="text-xs text-muted-foreground">Review Patterns</div>
                      <div className="text-lg font-bold">{patterns.reviewPatterns.length}</div>
                    </div>
                    <div className="p-3 rounded-lg border bg-muted/30">
                      <div className="text-xs text-muted-foreground">Feedback Patterns</div>
                      <div className="text-lg font-bold">{patterns.feedbackPatterns.length}</div>
                    </div>
                  </div>

                  {patterns.stats.applicationRate > 0 && (
                    <div className="p-3 rounded-lg border bg-muted/30">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium">Pattern Application Rate</span>
                        <span className="text-sm text-muted-foreground">
                          {Math.round(patterns.stats.applicationRate * 100)}%
                        </span>
                      </div>
                      <Progress value={patterns.stats.applicationRate * 100} className="h-2" />
                    </div>
                  )}

                  {patterns.reviewPatterns.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium flex items-center gap-2 mb-2">
                        <Shield className="h-4 w-4" />
                        Review-Based Patterns
                      </h4>
                      <div className="space-y-2">
                        {patterns.reviewPatterns.map((p, i) => (
                          <div key={i} className="p-3 rounded-lg border bg-card">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge variant="outline" className="text-xs capitalize">{p.category}</Badge>
                              <Badge variant={p.severity === "critical" ? "destructive" : "secondary"} className="text-xs">
                                {p.severity}
                              </Badge>
                              <span className="text-xs text-muted-foreground">seen {p.frequency}x</span>
                            </div>
                            <p className="text-sm mt-1">{p.description}</p>
                            <p className="text-xs text-blue-500 dark:text-blue-400 mt-1 italic">{p.avoidInstruction}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {patterns.feedbackPatterns.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium flex items-center gap-2 mb-2">
                        <TrendingUp className="h-4 w-4" />
                        Feedback-Based Patterns
                      </h4>
                      <div className="space-y-2">
                        {patterns.feedbackPatterns.map((p) => (
                          <div key={p.id} className="p-3 rounded-lg border bg-card">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge variant="outline" className="text-xs capitalize">{p.category}</Badge>
                              <span className="text-xs text-muted-foreground">{p.confidence}% confidence</span>
                            </div>
                            <p className="text-sm mt-1 font-mono text-xs">{p.pattern} → {p.replacement}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <TrendingUp className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">
                  Patterns will appear here as you use code reviews and provide feedback
                </p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
