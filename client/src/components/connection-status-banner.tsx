import { useEffect } from "react";
import { Wifi, WifiOff, Loader2, X, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ConnectionState } from "@/hooks/use-llm-connection";

interface ConnectionStatusBannerProps {
  connectionState: ConnectionState;
  wasReconnected: boolean;
  dismissReconnected: () => void;
  onRetry: () => void;
  testModeActive: boolean;
  testModeConnected: boolean;
}

export function ConnectionStatusBanner({
  connectionState,
  wasReconnected,
  dismissReconnected,
  onRetry,
  testModeActive,
  testModeConnected,
}: ConnectionStatusBannerProps) {
  useEffect(() => {
    if (wasReconnected) {
      const timer = setTimeout(dismissReconnected, 5000);
      return () => clearTimeout(timer);
    }
  }, [wasReconnected, dismissReconnected]);

  if (wasReconnected) {
    return (
      <div
        className="flex items-center justify-center gap-2 px-3 py-1.5 bg-emerald-500/10 border-b border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs animate-in slide-in-from-top duration-300"
        data-testid="banner-reconnected"
      >
        <Wifi className="h-3.5 w-3.5" />
        <span>Connection restored</span>
        <Button
          variant="ghost"
          size="icon"
          className="h-5 w-5 ml-1 hover:bg-emerald-500/10"
          onClick={dismissReconnected}
          data-testid="button-dismiss-reconnected"
        >
          <X className="h-3 w-3" />
        </Button>
      </div>
    );
  }

  if (testModeActive && testModeConnected) {
    return null;
  }

  if (connectionState === "disconnected") {
    return (
      <div
        className="flex items-center justify-center gap-2 px-3 py-1.5 bg-amber-500/10 border-b border-amber-500/20 text-amber-700 dark:text-amber-400 text-xs"
        data-testid="banner-disconnected"
      >
        <WifiOff className="h-3.5 w-3.5" />
        <span>LM Studio is not connected. AI features are unavailable.</span>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-xs hover:bg-amber-500/10"
          onClick={onRetry}
          data-testid="button-retry-connection"
        >
          <RefreshCw className="h-3 w-3 mr-1" />
          Retry
        </Button>
      </div>
    );
  }

  if (connectionState === "reconnecting") {
    return (
      <div
        className="flex items-center justify-center gap-2 px-3 py-1.5 bg-blue-500/10 border-b border-blue-500/20 text-blue-700 dark:text-blue-400 text-xs"
        data-testid="banner-reconnecting"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span>Reconnecting to LM Studio...</span>
      </div>
    );
  }

  return null;
}
