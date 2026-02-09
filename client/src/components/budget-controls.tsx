import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  DollarSign,
  Zap,
  Settings,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface BudgetStatus {
  withinBudget: boolean;
  tokensUsed: number;
  tokenLimit: number | null;
  costUsed: number;
  costLimit: number | null;
  tokenPercent: number;
  costPercent: number;
  warningLevel: "none" | "warning" | "critical" | "exceeded";
}

interface BudgetControlsProps {
  projectId: string;
}

function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`;
  if (tokens >= 1000) return `${(tokens / 1000).toFixed(1)}K`;
  return tokens.toString();
}

function formatCost(cost: number): string {
  return `$${cost.toFixed(4)}`;
}

function getWarningConfig(level: BudgetStatus["warningLevel"]) {
  switch (level) {
    case "exceeded":
      return { icon: ShieldX, color: "text-red-500", bg: "bg-red-500/10", border: "border-red-500/20", label: "Exceeded", variant: "destructive" as const };
    case "critical":
      return { icon: ShieldAlert, color: "text-orange-500", bg: "bg-orange-500/10", border: "border-orange-500/20", label: "Critical", variant: "outline" as const };
    case "warning":
      return { icon: AlertTriangle, color: "text-yellow-500", bg: "bg-yellow-500/10", border: "border-yellow-500/20", label: "Warning", variant: "outline" as const };
    default:
      return { icon: ShieldCheck, color: "text-green-500", bg: "bg-green-500/10", border: "border-green-500/20", label: "OK", variant: "secondary" as const };
  }
}

function getProgressColor(percent: number): string {
  if (percent >= 100) return "[&>div]:bg-red-500";
  if (percent >= 95) return "[&>div]:bg-orange-500";
  if (percent >= 80) return "[&>div]:bg-yellow-500";
  return "[&>div]:bg-green-500";
}

export function BudgetControls({ projectId }: BudgetControlsProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [tokenLimitEnabled, setTokenLimitEnabled] = useState(false);
  const [costLimitEnabled, setCostLimitEnabled] = useState(false);
  const [tokenLimitInput, setTokenLimitInput] = useState("");
  const [costLimitInput, setCostLimitInput] = useState("");
  const { toast } = useToast();

  const { data: budget, isLoading } = useQuery<BudgetStatus>({
    queryKey: ["/api/projects", projectId, "budget"],
    refetchInterval: 15000,
    enabled: !!projectId,
  });

  const updateMutation = useMutation({
    mutationFn: async (data: { tokenLimit: number | null; costLimit: number | null }) => {
      const res = await apiRequest("PUT", `/api/projects/${projectId}/budget`, data);
      return res.json();
    },
    onSuccess: (data: BudgetStatus) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "budget"] });
      toast({ title: "Budget limits updated" });
      setShowSettings(false);
    },
    onError: (err: Error) => {
      toast({ title: "Failed to update budget", description: err.message, variant: "destructive" });
    },
  });

  const initSettings = () => {
    if (budget) {
      setTokenLimitEnabled(budget.tokenLimit !== null);
      setCostLimitEnabled(budget.costLimit !== null);
      setTokenLimitInput(budget.tokenLimit ? String(budget.tokenLimit) : "100000");
      setCostLimitInput(budget.costLimit ? String(budget.costLimit) : "5.00");
    }
    setShowSettings(true);
  };

  const handleSave = () => {
    const tokenLimit = tokenLimitEnabled ? parseInt(tokenLimitInput, 10) : null;
    const costLimit = costLimitEnabled ? parseFloat(costLimitInput) : null;

    if (tokenLimit !== null && (isNaN(tokenLimit) || tokenLimit <= 0)) {
      toast({ title: "Invalid token limit", description: "Must be a positive number", variant: "destructive" });
      return;
    }
    if (costLimit !== null && (isNaN(costLimit) || costLimit <= 0)) {
      toast({ title: "Invalid cost limit", description: "Must be a positive number", variant: "destructive" });
      return;
    }

    updateMutation.mutate({ tokenLimit, costLimit });
  };

  if (isLoading || !budget) {
    return (
      <Card data-testid="budget-controls-loading">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">Budget Controls</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-20 flex items-center justify-center text-muted-foreground text-sm">
            Loading budget data...
          </div>
        </CardContent>
      </Card>
    );
  }

  const warningConfig = getWarningConfig(budget.warningLevel);
  const WarningIcon = warningConfig.icon;
  const hasLimits = budget.tokenLimit !== null || budget.costLimit !== null;

  if (showSettings) {
    return (
      <Card data-testid="budget-controls-settings">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">Budget Settings</CardTitle>
            </div>
          </div>
          <CardDescription>Set token and cost limits for this project</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="token-limit-toggle" className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-muted-foreground" />
                Token Limit
              </Label>
              <Switch
                id="token-limit-toggle"
                checked={tokenLimitEnabled}
                onCheckedChange={setTokenLimitEnabled}
                data-testid="switch-token-limit"
              />
            </div>
            {tokenLimitEnabled && (
              <Input
                type="number"
                placeholder="e.g. 100000"
                value={tokenLimitInput}
                onChange={(e) => setTokenLimitInput(e.target.value)}
                data-testid="input-token-limit"
              />
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="cost-limit-toggle" className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-muted-foreground" />
                Cost Limit (USD)
              </Label>
              <Switch
                id="cost-limit-toggle"
                checked={costLimitEnabled}
                onCheckedChange={setCostLimitEnabled}
                data-testid="switch-cost-limit"
              />
            </div>
            {costLimitEnabled && (
              <Input
                type="number"
                step="0.01"
                placeholder="e.g. 5.00"
                value={costLimitInput}
                onChange={(e) => setCostLimitInput(e.target.value)}
                data-testid="input-cost-limit"
              />
            )}
          </div>

          <div className="flex items-center gap-2 pt-2 flex-wrap">
            <Button
              onClick={handleSave}
              disabled={updateMutation.isPending}
              data-testid="button-save-budget"
            >
              {updateMutation.isPending ? "Saving..." : "Save Limits"}
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowSettings(false)}
              data-testid="button-cancel-budget"
            >
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid="budget-controls-panel">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <WarningIcon className={`h-5 w-5 ${warningConfig.color}`} />
            <CardTitle className="text-lg">Budget Controls</CardTitle>
            <Badge variant={warningConfig.variant} data-testid="badge-warning-level">
              {warningConfig.label}
            </Badge>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={initSettings}
            data-testid="button-budget-settings"
          >
            <Settings className="h-4 w-4" />
          </Button>
        </div>
        <CardDescription>
          {hasLimits ? "Token and cost usage against your limits" : "No limits set — click settings to configure"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-muted-foreground" />
                Tokens
              </span>
              <span className="font-medium" data-testid="text-token-usage">
                {formatTokens(budget.tokensUsed)}
                {budget.tokenLimit !== null && ` / ${formatTokens(budget.tokenLimit)}`}
              </span>
            </div>
            {budget.tokenLimit !== null && (
              <Progress
                value={budget.tokenPercent}
                className={`h-2 ${getProgressColor(budget.tokenPercent)}`}
                data-testid="progress-token"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5">
                <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                Cost
              </span>
              <span className="font-medium" data-testid="text-cost-usage">
                {formatCost(budget.costUsed)}
                {budget.costLimit !== null && ` / ${formatCost(budget.costLimit)}`}
              </span>
            </div>
            {budget.costLimit !== null && (
              <Progress
                value={budget.costPercent}
                className={`h-2 ${getProgressColor(budget.costPercent)}`}
                data-testid="progress-cost"
              />
            )}
          </div>
        </div>

        {budget.warningLevel !== "none" && (
          <div className={`flex items-start gap-2 p-2 rounded-md ${warningConfig.bg} border ${warningConfig.border}`} data-testid="budget-warning-banner">
            <WarningIcon className={`h-4 w-4 ${warningConfig.color} shrink-0 mt-0.5`} />
            <div className="text-xs">
              {budget.warningLevel === "exceeded" && (
                <span className="font-medium">Budget exceeded. Generation may be blocked.</span>
              )}
              {budget.warningLevel === "critical" && (
                <span className="font-medium">Budget nearly exhausted (95%+). Consider increasing limits.</span>
              )}
              {budget.warningLevel === "warning" && (
                <span className="font-medium">Approaching budget limit (80%+). Monitor usage.</span>
              )}
            </div>
          </div>
        )}

        {!hasLimits && (
          <div className="flex items-start gap-2 p-2 rounded-md bg-muted/50 border border-border/50">
            <ShieldCheck className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
            <div className="text-xs text-muted-foreground">
              No budget limits configured. Set limits to track and control spending.
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
