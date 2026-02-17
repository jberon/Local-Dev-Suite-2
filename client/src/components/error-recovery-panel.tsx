import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  AlertCircle,
  AlertTriangle,
  Bug,
  X,
  Wrench,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Trash2,
  Sparkles,
  FileCode,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export interface ErrorEntry {
  id: string;
  type: "generation" | "bundle" | "runtime" | "validation";
  message: string;
  timestamp: number;
  file?: string;
  line?: number;
  column?: number;
  stack?: string;
  suggestion?: string;
}

export interface ErrorRecoveryPanelProps {
  errors: ErrorEntry[];
  onFixError: (error: ErrorEntry, suggestion: string) => void;
  onDismiss: (errorId: string) => void;
  onDismissAll: () => void;
  isFixing: boolean;
  lastPrompt?: string;
}

function generateSuggestion(error: ErrorEntry): string {
  if (error.suggestion) return error.suggestion;

  const { message } = error;

  // Cannot find module
  if (message.includes("Cannot find module")) {
    const match = message.match(/Cannot find module ['"](.+?)['"]/);
    if (match) {
      return `Add missing import for "${match[1]}"`;
    }
    return "Add missing import";
  }

  // is not defined
  if (message.includes("is not defined")) {
    const match = message.match(/(.+?)\s+is not defined/);
    if (match) {
      return `Define ${match[1]} or add its import`;
    }
    return "Define variable or add its import";
  }

  // Unexpected token
  if (message.includes("Unexpected token")) {
    const match = message.match(/near (.+?)(?:\s|$)/);
    const context = match ? match[1].slice(0, 20) : "token";
    return `Fix syntax error near "${context}"`;
  }

  // Type error
  if (message.includes("Type error") || message.includes("is not assignable")) {
    return "Fix type mismatch";
  }

  // Cannot read properties of undefined
  if (message.includes("Cannot read properties of undefined")) {
    const match = message.match(/Cannot read properties of undefined \(reading '(.+?)'\)/);
    if (match) {
      return `Add null check for "${match[1]}"`;
    }
    return "Add null check for undefined property";
  }

  // Default fallback
  return `Fix the error: ${message.slice(0, 50)}${message.length > 50 ? "..." : ""}`;
}

function getErrorTypeColor(
  type: ErrorEntry["type"]
): { badge: string; icon: string; bg: string } {
  switch (type) {
    case "runtime":
      return {
        badge: "bg-red-500/10 text-red-500 border-red-500/20",
        icon: "text-red-500",
        bg: "bg-red-500/5",
      };
    case "bundle":
      return {
        badge: "bg-orange-500/10 text-orange-500 border-orange-500/20",
        icon: "text-orange-500",
        bg: "bg-orange-500/5",
      };
    case "validation":
      return {
        badge: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
        icon: "text-yellow-500",
        bg: "bg-yellow-500/5",
      };
    case "generation":
      return {
        badge: "bg-blue-500/10 text-blue-500 border-blue-500/20",
        icon: "text-blue-500",
        bg: "bg-blue-500/5",
      };
  }
}

function getErrorIcon(type: ErrorEntry["type"]) {
  switch (type) {
    case "runtime":
      return Bug;
    case "bundle":
      return AlertTriangle;
    case "validation":
      return AlertCircle;
    case "generation":
      return Sparkles;
  }
}

function ErrorCard({
  error,
  onFix,
  onDismiss,
  isFixing,
}: {
  error: ErrorEntry;
  onFix: () => void;
  onDismiss: () => void;
  isFixing: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [stackExpanded, setStackExpanded] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const suggestion = generateSuggestion(error);
  const colorClasses = getErrorTypeColor(error.type);
  const IconComponent = getErrorIcon(error.type);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(error.message);
    setCopiedId(error.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <Card className={`hover-elevate border ${colorClasses.bg}`}>
      <CardContent className="p-4">
        <div className="space-y-3">
          {/* Header with type badge, message, and dismiss button */}
          <div className="flex items-start gap-3">
            <IconComponent className={`h-4 w-4 mt-1 shrink-0 ${colorClasses.icon}`} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <Badge
                  variant="outline"
                  className={`capitalize text-xs ${colorClasses.badge}`}
                  data-testid={`badge-error-type-${error.type}`}
                >
                  {error.type}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {formatDistanceToNow(error.timestamp, { addSuffix: true })}
                </span>
              </div>
              <p className="text-sm font-mono break-words text-foreground">{error.message}</p>
            </div>
            <Button
              size="icon"
              variant="ghost"
              onClick={onDismiss}
              className="h-8 w-8 shrink-0"
              data-testid={`button-dismiss-error-${error.id}`}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* File/Line info if available */}
          {(error.file || error.line !== undefined) && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <FileCode className="h-3.5 w-3.5" />
              <span>
                {error.file}
                {error.line !== undefined && `:${error.line}`}
                {error.column !== undefined && `:${error.column}`}
              </span>
            </div>
          )}

          {/* Stack trace section */}
          {error.stack && (
            <div>
              <button
                onClick={() => setStackExpanded(!stackExpanded)}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                data-testid={`button-toggle-stack-${error.id}`}
              >
                {stackExpanded ? (
                  <ChevronDown className="h-3 w-3" />
                ) : (
                  <ChevronRight className="h-3 w-3" />
                )}
                Stack trace
              </button>
              {stackExpanded && (
                <pre
                  className="mt-2 font-mono text-xs bg-background/50 p-2 rounded border max-h-32 overflow-auto text-muted-foreground"
                  data-testid={`pre-stack-trace-${error.id}`}
                >
                  {error.stack}
                </pre>
              )}
            </div>
          )}

          {/* Suggestion section */}
          <div className="flex items-start gap-2 bg-background/40 rounded border border-border/50 p-3">
            <Wrench className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-muted-foreground mb-2">Suggested fix:</p>
              <p className="text-sm text-foreground break-words">{suggestion}</p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 pt-2">
            <Button
              size="sm"
              variant="default"
              onClick={onFix}
              disabled={isFixing}
              className="flex-1"
              data-testid={`button-fix-error-${error.id}`}
            >
              {isFixing ? (
                <>
                  <Sparkles className="h-3.5 w-3.5 mr-1.5 animate-pulse" />
                  Fixing...
                </>
              ) : (
                <>
                  <Wrench className="h-3.5 w-3.5 mr-1.5" />
                  Fix This
                </>
              )}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleCopy}
              data-testid={`button-copy-error-${error.id}`}
            >
              {copiedId === error.id ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ErrorTypeGroup({
  type,
  errors,
  onFix,
  onDismiss,
  isFixing,
}: {
  type: ErrorEntry["type"];
  errors: ErrorEntry[];
  onFix: (error: ErrorEntry) => void;
  onDismiss: (errorId: string) => void;
  isFixing: boolean;
}) {
  const [expanded, setExpanded] = useState(true);
  const colorClasses = getErrorTypeColor(type);
  const IconComponent = getErrorIcon(type);

  return (
    <div className="space-y-2">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 px-4 py-3 rounded-md border bg-background/40 hover:bg-background/60 transition-colors"
        data-testid={`button-toggle-error-type-${type}`}
      >
        {expanded ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        )}
        <IconComponent className={`h-4 w-4 ${colorClasses.icon}`} />
        <span className="text-sm font-medium capitalize">{type} Errors</span>
        <Badge variant="outline" className="ml-auto text-xs">
          {errors.length}
        </Badge>
      </button>
      {expanded && (
        <div className="space-y-2 pl-2">
          {errors.map((error) => (
            <ErrorCard
              key={error.id}
              error={error}
              onFix={() => onFix(error)}
              onDismiss={() => onDismiss(error.id)}
              isFixing={isFixing}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function ErrorRecoveryPanel({
  errors,
  onFixError,
  onDismiss,
  onDismissAll,
  isFixing,
  lastPrompt,
}: ErrorRecoveryPanelProps) {
  const groupedErrors = useMemo(() => {
    const groups: Record<ErrorEntry["type"], ErrorEntry[]> = {
      runtime: [],
      bundle: [],
      validation: [],
      generation: [],
    };

    for (const error of errors) {
      groups[error.type].push(error);
    }

    return groups;
  }, [errors]);

  const errorTypes: ErrorEntry["type"][] = [
    "runtime",
    "bundle",
    "validation",
    "generation",
  ];
  const visibleGroups = errorTypes.filter((type) => groupedErrors[type].length > 0);

  if (errors.length === 0) {
    return (
      <Card className="border-2 border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <AlertCircle className="h-8 w-8 text-muted-foreground mb-3" />
          <p className="text-sm font-medium text-foreground">No errors detected</p>
          <p className="text-xs text-muted-foreground mt-1">
            Your code is running smoothly!
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-red-500" />
            <CardTitle className="text-lg">Error Recovery</CardTitle>
            <Badge className="bg-red-500/10 text-red-500 border-red-500/20">
              {errors.length}
            </Badge>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={onDismissAll}
            data-testid="button-dismiss-all-errors"
          >
            <Trash2 className="h-3.5 w-3.5 mr-1.5" />
            Dismiss All
          </Button>
        </div>
        {lastPrompt && (
          <p className="text-xs text-muted-foreground mt-2">
            Last prompt: {lastPrompt.slice(0, 100)}
            {lastPrompt.length > 100 ? "..." : ""}
          </p>
        )}
      </CardHeader>
      <CardContent>
        <ScrollArea className="w-full rounded-md border">
          <div className="p-4 space-y-4">
            {visibleGroups.map((type) => (
              <ErrorTypeGroup
                key={type}
                type={type}
                errors={groupedErrors[type]}
                onFix={(error) => {
                  const suggestion = generateSuggestion(error);
                  onFixError(error, suggestion);
                }}
                onDismiss={onDismiss}
                isFixing={isFixing}
              />
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
