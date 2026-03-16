export interface ErrorSuggestion {
  title: string;
  description: string;
  action?: () => void;
  actionLabel?: string;
}

export interface ErrorClassification {
  type: string;
  icon: "wifi-off" | "refresh" | "bug" | "alert";
  severity: "critical" | "warning" | "info";
  transient: boolean;
  recoveryHint: "reconnect" | "retry" | "simplify" | "switch-model" | "reload";
  suggestions: ErrorSuggestion[];
}

export function classifyError(error: string): ErrorClassification {
  const lowerErr = error.toLowerCase();

  if (lowerErr.includes("econnrefused") || lowerErr.includes("network") || lowerErr.includes("fetch") || lowerErr.includes("connection")) {
    return {
      type: "Connection Error",
      icon: "wifi-off",
      severity: "critical",
      transient: true,
      recoveryHint: "reconnect",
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
      icon: "refresh",
      severity: "warning",
      transient: true,
      recoveryHint: "switch-model",
      suggestions: [
        { title: "Try a faster model", description: "Switch to a smaller model that responds more quickly." },
        { title: "Simplify your prompt", description: "Try a shorter, more focused description to reduce generation time." },
        { title: "Check system resources", description: "Close other applications to free up memory and CPU." },
      ],
    };
  }

  if (lowerErr.includes("syntax") || lowerErr.includes("parse") || lowerErr.includes("invalid") || lowerErr.includes("validation") || lowerErr.includes("unexpected token")) {
    return {
      type: "Validation Error",
      icon: "bug",
      severity: "warning",
      transient: true,
      recoveryHint: "retry",
      suggestions: [
        { title: "Retry generation", description: "The AI sometimes produces imperfect output. Retrying often fixes it." },
        { title: "Simplify your request", description: "Start with a simpler version and iterate from there." },
        { title: "Rephrase your prompt", description: "Try describing your app differently with clearer structure." },
      ],
    };
  }

  return {
    type: "Error",
    icon: "alert",
    severity: "info",
    transient: false,
    recoveryHint: "reload",
    suggestions: [
      { title: "Try again", description: "Temporary issues often resolve on retry." },
      { title: "Simplify", description: "Try a simpler prompt to isolate the issue." },
      { title: "Check settings", description: "Verify your model and API configuration in Settings." },
    ],
  };
}
