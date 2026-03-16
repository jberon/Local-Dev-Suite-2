import { Component, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, RefreshCw, ArrowRight } from "lucide-react";
import { classifyError, type ErrorClassification } from "@/lib/error-classifier";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, classification: ErrorClassification) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  classification: ErrorClassification | null;
  retryCount: number;
}

export class ErrorBoundary extends Component<Props, State> {
  private maxRetries = 2;

  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, classification: null, retryCount: 0 };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      error,
      classification: classifyError(error.message),
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    const classification = classifyError(error.message);
    console.error(`[ErrorBoundary] ${classification.type}:`, error, errorInfo);
    this.props.onError?.(error, classification);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, classification: null, retryCount: 0 });
  };

  handleRetry = () => {
    if (this.state.retryCount >= this.maxRetries) return;
    this.setState((prev) => ({
      hasError: false,
      error: null,
      classification: null,
      retryCount: prev.retryCount + 1,
    }));
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const { error, classification, retryCount } = this.state;
      const canRetry = retryCount < this.maxRetries;

      return (
        <div className="flex items-center justify-center h-full p-4" data-testid="error-boundary-fallback">
          <Card className="max-w-md w-full rounded-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-5 w-5" />
                {classification?.type || "Something went wrong"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                An error occurred while rendering this component. This might be due to invalid generated code or a temporary issue.
              </p>
              {classification && classification.suggestions.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">What you can try</p>
                  {classification.suggestions.slice(0, 2).map((s, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-xs text-muted-foreground" data-testid={`suggestion-${idx}`}>
                      <ArrowRight className="h-3 w-3 mt-0.5 flex-shrink-0" />
                      <span><span className="font-medium text-foreground">{s.title}:</span> {s.description}</span>
                    </div>
                  ))}
                </div>
              )}
              {error && (
                <pre className="text-xs bg-muted p-3 rounded-lg overflow-x-auto max-h-32">
                  {error.message}
                </pre>
              )}
              {retryCount > 0 && (
                <p className="text-xs text-muted-foreground">
                  Retry {retryCount} of {this.maxRetries}
                </p>
              )}
            </CardContent>
            <CardFooter className="gap-2">
              {canRetry && (
                <Button onClick={this.handleRetry} className="gap-2 rounded-lg" data-testid="button-try-again">
                  <RefreshCw className="h-4 w-4" />
                  Try Again
                </Button>
              )}
              <Button variant="outline" onClick={() => window.location.reload()} className="rounded-lg" data-testid="button-reload-page">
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

interface PreviewErrorBoundaryProps {
  children: ReactNode;
}

export function PreviewErrorBoundary({ children }: PreviewErrorBoundaryProps) {
  return (
    <ErrorBoundary
      fallback={
        <div className="flex flex-col items-center justify-center h-full p-8 text-center" data-testid="preview-error-fallback">
          <AlertTriangle className="h-12 w-12 text-yellow-500 mb-4" />
          <h3 className="font-medium text-lg mb-2">Preview Unavailable</h3>
          <p className="text-sm text-muted-foreground max-w-xs">
            The generated code couldn't be previewed. This might be due to a syntax error or incompatible code structure.
          </p>
        </div>
      }
    >
      {children}
    </ErrorBoundary>
  );
}
