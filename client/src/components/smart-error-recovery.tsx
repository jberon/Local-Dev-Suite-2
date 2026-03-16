import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  AlertTriangle, RefreshCw, WifiOff, Bug, Lightbulb,
  ChevronDown, ChevronUp, Copy, Check, Zap, Brain, ShieldCheck,
} from "lucide-react";
import { classifyError } from "@/lib/error-classifier";
import { useQuery } from "@tanstack/react-query";

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  "wifi-off": WifiOff,
  "refresh": RefreshCw,
  "bug": Bug,
  "alert": AlertTriangle,
};

interface FixConfidence {
  confidence: "high" | "medium" | "low" | "unknown";
  fixRate: number;
  hasAutoFix: boolean;
  fixType: "local" | "llm" | "unknown";
  autoFix?: string;
}

interface SmartErrorRecoveryProps {
  error: string | null;
  errorType?: "connection" | "generation" | "validation" | "timeout" | "unknown";
  onRetry?: () => void;
  onReconnect?: () => void;
  onDismiss?: () => void;
  isRetrying?: boolean;
}

function ConfidenceIndicator({ confidence, fixRate, fixType }: { confidence: string; fixRate: number; fixType: string }) {
  const config = confidence !== "unknown" ? ({
    high: { label: "High confidence fix", className: "text-emerald-600" },
    medium: { label: "Moderate confidence fix", className: "text-amber-600" },
    low: { label: "Experimental fix", className: "text-red-500" },
  }[confidence] || null) : null;

  return (
    <div className="flex items-center gap-2 flex-wrap" data-testid="indicator-fix-confidence">
      {config && (
        <div className={`flex items-center gap-1 text-xs ${config.className}`}>
          <ShieldCheck className="h-3 w-3" />
          <span>{config.label}</span>
          {fixRate > 0 && <span className="text-muted-foreground">({fixRate}% success rate)</span>}
        </div>
      )}
      {fixType === "local" && (
        <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
          <Zap className="h-2.5 w-2.5 mr-1" />
          Quick fix
        </Badge>
      )}
      {fixType === "llm" && (
        <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-600 border-purple-500/20">
          <Brain className="h-2.5 w-2.5 mr-1" />
          AI-powered
        </Badge>
      )}
    </div>
  );
}

export function SmartErrorRecovery({
  error,
  onRetry,
  onReconnect,
  onDismiss,
  isRetrying = false,
}: SmartErrorRecoveryProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!error) return null;

  const classified = classifyError(error);
  const { type, suggestions, severity, recoveryHint } = classified;
  const ErrorIcon = iconMap[classified.icon] || AlertTriangle;

  const confidenceUrl = `/api/error-learning/fix-confidence?message=${encodeURIComponent(error)}`;
  const { data: fixInfo } = useQuery<FixConfidence>({
    queryKey: [confidenceUrl],
    enabled: !!error,
  });

  const handleCopy = () => {
    navigator.clipboard.writeText(error);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card className="overflow-visible border-destructive/30 bg-destructive/5" data-testid="card-error-recovery">
      <div className="p-3 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-destructive/10">
              <ErrorIcon className="h-4 w-4 text-destructive" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-medium text-foreground" data-testid="text-error-type">{type}</span>
                <Badge variant="secondary" className={`text-xs px-1.5 py-0 ${severity === "critical" ? "bg-destructive/10 text-destructive border-destructive/20" : severity === "warning" ? "bg-amber-500/10 text-amber-600 border-amber-500/20" : "bg-muted text-muted-foreground border-border"}`}>
                  {severity === "critical" ? "Failed" : severity === "warning" ? "Issue" : "Notice"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1" data-testid="text-error-preview">
                {error.length > 80 ? error.slice(0, 80) + "..." : error}
              </p>
            </div>
          </div>
          {onDismiss && (
            <Button variant="ghost" size="icon" onClick={onDismiss} data-testid="button-dismiss-error" className="h-7 w-7">
              <ChevronUp className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        {fixInfo && (fixInfo.confidence !== "unknown" || fixInfo.fixType !== "unknown") && (
          <ConfidenceIndicator
            confidence={fixInfo.confidence}
            fixRate={fixInfo.fixRate}
            fixType={fixInfo.fixType}
          />
        )}

        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lightbulb className="h-3.5 w-3.5" />
            <span className="font-medium">Suggestions</span>
          </div>
          {suggestions.map((s, idx) => (
            <div key={idx} className="flex items-start gap-2 pl-5" data-testid={`suggestion-${idx}`}>
              <div className="w-1 h-1 rounded-full bg-muted-foreground/40 mt-1.5 flex-shrink-0" />
              <div>
                <span className="text-xs font-medium text-foreground">{s.title}</span>
                <span className="text-xs text-muted-foreground ml-1">{s.description}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onRetry && (
            <Button
              size="sm"
              onClick={onRetry}
              disabled={isRetrying}
              data-testid="button-retry-error"
            >
              {isRetrying ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Retrying...
                </>
              ) : fixInfo?.fixType === "local" ? (
                <>
                  <Zap className="h-3.5 w-3.5 mr-1.5" />
                  Quick Fix
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                  Try Again
                </>
              )}
            </Button>
          )}
          {onReconnect && (
            <Button
              variant="outline"
              size="sm"
              onClick={onReconnect}
              data-testid="button-reconnect"
            >
              <WifiOff className="h-3.5 w-3.5 mr-1.5" />
              Reconnect
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="text-xs gap-1 text-muted-foreground"
            onClick={() => setExpanded(!expanded)}
            data-testid="button-toggle-details"
          >
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            Details
          </Button>
        </div>

        {expanded && (
          <div className="relative">
            <pre className="p-2 bg-muted rounded-lg text-xs overflow-x-auto max-h-32 text-muted-foreground" data-testid="text-error-full">
              {error}
            </pre>
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-1 right-1 h-6 w-6"
              onClick={handleCopy}
              data-testid="button-copy-error"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
