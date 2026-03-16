import { Component, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, RefreshCw, Wifi, Clock, FileWarning, HelpCircle, Settings, ArrowRight } from "lucide-react";
import { classifyError as classifyErrorString, type ErrorClassification } from "@/lib/error-classifier";

type ErrorType = "network" | "llm_timeout" | "parse_error" | "render_error" | "unknown";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  context?: "preview" | "chat" | "settings" | "general";
  onError?: (error: Error, errorType: ErrorType) => void;
  onNavigate?: (path: string) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorType: ErrorType;
  classification: ErrorClassification | null;
  retryCount: number;
  isRetrying: boolean;
  autoRetryScheduled: boolean;
}

function classifyError(error: Error): ErrorType {
  const message = error.message.toLowerCase();
  const name = error.name.toLowerCase();

  if (message.includes("network") || message.includes("fetch") || message.includes("connection") || name === "typeerror" && message.includes("failed to fetch")) {
    return "network";
  }
  if (message.includes("timeout") || message.includes("timed out") || message.includes("aborted")) {
    return "llm_timeout";
  }
  if (message.includes("json") || message.includes("parse") || message.includes("unexpected token")) {
    return "parse_error";
  }
  if (message.includes("render") || message.includes("component") || message.includes("react")) {
    return "render_error";
  }
  return "unknown";
}

function getErrorConfig(errorType: ErrorType): { icon: typeof AlertTriangle; title: string; description: string; retryable: boolean } {
  switch (errorType) {
    case "network":
      return {
        icon: Wifi,
        title: "Connection Issue",
        description: "Unable to connect to the server. Check your network connection and try again.",
        retryable: true,
      };
    case "llm_timeout":
      return {
        icon: Clock,
        title: "Request Timed Out",
        description: "The AI model is taking too long to respond. This might happen with complex requests.",
        retryable: true,
      };
    case "parse_error":
      return {
        icon: FileWarning,
        title: "Invalid Response",
        description: "Received an unexpected response format. The AI might be overloaded.",
        retryable: true,
      };
    case "render_error":
      return {
        icon: AlertTriangle,
        title: "Display Error",
        description: "Something went wrong while displaying this content. The generated code might have issues.",
        retryable: true,
      };
    default:
      return {
        icon: HelpCircle,
        title: "Unexpected Error",
        description: "An unexpected error occurred. Try refreshing the page.",
        retryable: true,
      };
  }
}

function getContextAction(errorType: ErrorType, context?: string, classification?: ErrorClassification | null): { label: string; path: string } | null {
  if (context === "preview" && errorType === "render_error") {
    return null;
  }
  if (classification?.settingsPath) {
    const labels: Record<string, string> = {
      "Connection Error": "Check Connection",
      "Authentication Error": "Update API Key",
      "Access Denied": "Check Permissions",
      "Timeout Error": "Switch Model",
      "Memory Error": "Change Profile",
      "Model Not Found": "Configure Model",
    };
    return { label: labels[classification.type] || "Open Settings", path: classification.settingsPath };
  }
  if (errorType === "network") {
    return { label: "Check Settings", path: "/settings" };
  }
  if (errorType === "llm_timeout") {
    return { label: "Switch Model", path: "/settings" };
  }
  return null;
}

export class EnhancedErrorBoundary extends Component<Props, State> {
  private maxRetries = 3;
  private retryDelays = [1000, 2000, 4000];
  private autoRetryTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorType: "unknown",
      classification: null,
      retryCount: 0,
      isRetrying: false,
      autoRetryScheduled: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    const errorType = classifyError(error);
    const classification = classifyErrorString(error.message);
    return {
      hasError: true,
      error,
      errorType,
      classification,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    const errorType = classifyError(error);
    console.error(`[ErrorBoundary] ${errorType}:`, error, errorInfo);
    this.props.onError?.(error, errorType);

    const classification = classifyErrorString(error.message);
    if (classification.transient && this.state.retryCount < 1) {
      this.autoRetryTimer = setTimeout(() => {
        this.handleRetry();
      }, this.retryDelays[0]);
      this.setState({ autoRetryScheduled: true });
    }
  }

  componentWillUnmount() {
    if (this.autoRetryTimer) {
      clearTimeout(this.autoRetryTimer);
    }
  }

  handleRetry = async () => {
    const { retryCount } = this.state;

    if (retryCount >= this.maxRetries) {
      return;
    }

    this.setState({ isRetrying: true, autoRetryScheduled: false });

    const delay = this.retryDelays[retryCount] || 4000;
    await new Promise((resolve) => setTimeout(resolve, delay));

    this.setState({
      hasError: false,
      error: null,
      errorType: "unknown",
      classification: null,
      retryCount: retryCount + 1,
      isRetrying: false,
    });
  };

  handleReset = () => {
    if (this.autoRetryTimer) {
      clearTimeout(this.autoRetryTimer);
    }
    this.setState({
      hasError: false,
      error: null,
      errorType: "unknown",
      classification: null,
      retryCount: 0,
      isRetrying: false,
      autoRetryScheduled: false,
    });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    const { hasError, error, errorType, classification, retryCount, isRetrying, autoRetryScheduled } = this.state;

    if (hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const config = getErrorConfig(errorType);
      const Icon = config.icon;
      const canRetry = config.retryable && retryCount < this.maxRetries;
      const contextAction = getContextAction(errorType, this.props.context, classification);

      return (
        <div className="flex items-center justify-center h-full p-4" data-testid="error-boundary-fallback">
          <Card className="max-w-md w-full rounded-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <Icon className="h-5 w-5" />
                {config.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {config.description}
              </p>
              {classification && classification.suggestions.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Suggestions</p>
                  {classification.suggestions.slice(0, 2).map((s, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-xs text-muted-foreground" data-testid={`suggestion-${idx}`}>
                      <ArrowRight className="h-3 w-3 mt-0.5 flex-shrink-0" />
                      <span><span className="font-medium text-foreground">{s.title}:</span> {s.description}</span>
                    </div>
                  ))}
                </div>
              )}
              {error && (
                <details className="text-xs">
                  <summary className="cursor-pointer text-muted-foreground hover:text-foreground transition-colors duration-200">
                    Technical details
                  </summary>
                  <pre className="mt-2 bg-muted p-3 rounded-lg overflow-x-auto max-h-32">
                    {error.message}
                    {error.stack && `\n\n${error.stack}`}
                  </pre>
                </details>
              )}
              {retryCount > 0 && (
                <p className="text-xs text-muted-foreground">
                  Retry attempt {retryCount} of {this.maxRetries}
                </p>
              )}
              {autoRetryScheduled && (
                <p className="text-xs text-muted-foreground animate-pulse">
                  Auto-retrying shortly...
                </p>
              )}
            </CardContent>
            <CardFooter className="gap-2 flex-wrap">
              {canRetry && (
                <Button
                  onClick={this.handleRetry}
                  disabled={isRetrying}
                  className="gap-2 rounded-lg"
                  data-testid="button-retry"
                >
                  <RefreshCw className={`h-4 w-4 ${isRetrying ? "animate-spin" : ""}`} />
                  {isRetrying ? "Retrying..." : "Retry"}
                </Button>
              )}
              {contextAction && this.props.onNavigate && (
                <Button
                  variant="outline"
                  onClick={() => this.props.onNavigate?.(contextAction.path)}
                  className="gap-2 rounded-lg"
                  data-testid="button-context-action"
                >
                  <Settings className="h-4 w-4" />
                  {contextAction.label}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={this.handleReset}
                className="rounded-lg"
                data-testid="button-dismiss"
              >
                Dismiss
              </Button>
              <Button
                variant="ghost"
                onClick={this.handleReload}
                className="rounded-lg"
                data-testid="button-reload"
              >
                Reload Page
              </Button>
            </CardFooter>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

interface NetworkErrorBoundaryProps {
  children: ReactNode;
  onRetry?: () => void;
}

export function NetworkErrorBoundary({ children, onRetry }: NetworkErrorBoundaryProps) {
  return (
    <EnhancedErrorBoundary
      context="general"
      onError={(error, type) => {
        if (type === "network" && onRetry) {
          setTimeout(onRetry, 2000);
        }
      }}
    >
      {children}
    </EnhancedErrorBoundary>
  );
}
