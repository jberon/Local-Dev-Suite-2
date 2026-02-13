export interface ErrorSuggestion {
  title: string;
  description: string;
  action?: () => void;
  actionLabel?: string;
}

export interface ErrorClassification {
  type: string;
  icon: "wifi-off" | "refresh" | "bug" | "alert";
  suggestions: ErrorSuggestion[];
}

export function classifyError(error: string): ErrorClassification {
  const lowerErr = error.toLowerCase();

  if (lowerErr.includes("econnrefused") || lowerErr.includes("network") || lowerErr.includes("fetch") || lowerErr.includes("connection")) {
    return {
      type: "Connection Error",
      icon: "wifi-off",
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
      icon: "bug",
      suggestions: [
        { title: "Rephrase your prompt", description: "Try describing your app differently with clearer structure." },
        { title: "Try again", description: "The AI sometimes generates imperfect code. Retrying often fixes it." },
        { title: "Break it down", description: "Start with a simpler version and iterate from there." },
      ],
    };
  }

  return {
    type: "Error",
    icon: "alert",
    suggestions: [
      { title: "Try again", description: "Temporary issues often resolve on retry." },
      { title: "Simplify", description: "Try a simpler prompt to isolate the issue." },
      { title: "Check settings", description: "Verify your model and API configuration in Settings." },
    ],
  };
}
