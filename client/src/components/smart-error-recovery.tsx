import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  AlertTriangle, RefreshCw, WifiOff, Bug, Lightbulb,
  ChevronDown, ChevronUp, Copy, Check,
} from "lucide-react";

interface ErrorSuggestion {
  title: string;
  description: string;
  action?: () => void;
  actionLabel?: string;
}

interface SmartErrorRecoveryProps {
  error: string | null;
  errorType?: "connection" | "generation" | "validation" | "timeout" | "unknown";
  onRetry?: () => void;
  onReconnect?: () => void;
  onDismiss?: () => void;
  isRetrying?: boolean;
}

function classifyError(error: string): { type: string; icon: React.ComponentType<{ className?: string }>; suggestions: ErrorSuggestion[] } {
  const lowerErr = error.toLowerCase();

  if (lowerErr.includes("econnrefused") || lowerErr.includes("network") || lowerErr.includes("fetch") || lowerErr.includes("connection")) {
    return {
      type: "Connection Error",
      icon: WifiOff,
      suggestions: [
        { title: "Check LM Studio", description: "Make sure LM Studio is running and a model is loaded." },
        { title: "Verify endpoint", description: "Go to Settings and confirm your API endpoint URL is correct." },
        { title: "Restart server", description: "Try restarting LM Studio or the cloud provider service." },
      ],
    };
  }

  if (lowerErr.includes("timeout") || lowerErr.includes("timed out") || lowerErr.includes("deadline")) {
    return {
      type: "Timeout Error",
      icon: RefreshCw,
      suggestions: [
        { title: "Simplify your prompt", description: "Try a shorter, more focused description to reduce generation time." },
        { title: "Use a smaller model", description: "Larger models take longer. Try a smaller, faster model." },
        { title: "Check system resources", description: "Close other applications to free up memory and CPU." },
      ],
    };
  }

  if (lowerErr.includes("syntax") || lowerErr.includes("parse") || lowerErr.includes("invalid") || lowerErr.includes("validation")) {
    return {
      type: "Validation Error",
      icon: Bug,
      suggestions: [
        { title: "Rephrase your prompt", description: "Try describing your app differently with clearer structure." },
        { title: "Try again", description: "The AI sometimes generates imperfect code. Retrying often fixes it." },
        { title: "Break it down", description: "Start with a simpler version and iterate from there." },
      ],
    };
  }

  return {
    type: "Error",
    icon: AlertTriangle,
    suggestions: [
      { title: "Try again", description: "Temporary issues often resolve on retry." },
      { title: "Simplify", description: "Try a simpler prompt to isolate the issue." },
      { title: "Check settings", description: "Verify your model and API configuration in Settings." },
    ],
  };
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

  const { type, icon: ErrorIcon, suggestions } = classifyError(error);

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
            <div className="flex items-center justify-center w-8 h-8 rounded-md bg-destructive/10">
              <ErrorIcon className="h-4 w-4 text-destructive" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-medium text-foreground" data-testid="text-error-type">{type}</span>
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-destructive/10 text-destructive border-destructive/20">
                  Failed
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1" data-testid="text-error-preview">
                {error.length > 80 ? error.slice(0, 80) + "..." : error}
              </p>
            </div>
          </div>
          {onDismiss && (
            <Button variant="ghost" size="icon" onClick={onDismiss} data-testid="button-dismiss-error">
              <ChevronUp className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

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
              <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isRetrying ? "animate-spin" : ""}`} />
              {isRetrying ? "Retrying..." : "Try Again"}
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
            <pre className="p-2 bg-muted rounded-md text-[10px] overflow-x-auto max-h-32 text-muted-foreground" data-testid="text-error-full">
              {error}
            </pre>
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-1 right-1"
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
