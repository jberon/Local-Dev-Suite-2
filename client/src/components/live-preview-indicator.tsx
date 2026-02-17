import { useState, useEffect, useRef } from "react";
import { Eye, EyeOff, Loader2, Zap, AlertTriangle, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface LivePreviewIndicatorProps {
  isGenerating: boolean;
  streamingCode: string;
  generationPhase?: string | null;
  bundleErrors?: string[];
  isCompiling?: boolean;
  lastBundleTime?: number;
  onToggleLivePreview?: (enabled: boolean) => void;
  livePreviewEnabled?: boolean;
}

export function LivePreviewIndicator({
  isGenerating,
  streamingCode,
  generationPhase = null,
  bundleErrors = [],
  isCompiling = false,
  lastBundleTime = 0,
  onToggleLivePreview,
  livePreviewEnabled = true,
}: LivePreviewIndicatorProps) {
  const [isActive, setIsActive] = useState(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Determine if the indicator should be visible
  useEffect(() => {
    setIsActive(isGenerating && livePreviewEnabled);
  }, [isGenerating, livePreviewEnabled]);

  // Handle debounced updates during streaming
  useEffect(() => {
    if (!isActive || !streamingCode) return;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      // Debounced every 2 seconds during streaming
      // This is where intermediate preview snapshots would be processed
    }, 2000);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [isActive, streamingCode]);

  if (!isActive) {
    return null;
  }

  const errorCount = bundleErrors.length;
  const statusText = isCompiling
    ? "Compiling..."
    : errorCount > 0
      ? `${errorCount} error${errorCount !== 1 ? "s" : ""}`
      : "Ready";

  const statusVariant =
    errorCount > 0 ? "destructive" : isCompiling ? "secondary" : "default";

  return (
    <div
      className="fixed top-4 right-4 z-40 pointer-events-auto"
      data-testid="overlay-live-preview-indicator"
    >
      <div
        className="bg-card/95 backdrop-blur-sm border border-border rounded-md shadow-lg p-3 flex flex-col gap-2 min-w-fit"
        data-testid="container-live-preview-status"
      >
        {/* Header with Live badge and toggle */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="relative h-2 w-2">
              <div
                className="absolute inset-0 rounded-full bg-emerald-500 animate-pulse"
                data-testid="indicator-streaming-pulse"
              />
              <Radio className="h-2 w-2 text-emerald-500" />
            </div>
            <Badge
              variant="outline"
              className="text-xs font-semibold px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700"
              data-testid="badge-live-status"
            >
              Live
            </Badge>
          </div>

          <Button
            size="icon"
            variant="ghost"
            onClick={() => onToggleLivePreview?.(!livePreviewEnabled)}
            className="h-6 w-6 hover-elevate"
            data-testid="button-toggle-live-preview"
            title={livePreviewEnabled ? "Disable live preview" : "Enable live preview"}
          >
            {livePreviewEnabled ? (
              <Eye className="h-4 w-4 text-foreground" />
            ) : (
              <EyeOff className="h-4 w-4 text-muted-foreground" />
            )}
          </Button>
        </div>

        {/* Generation phase and compilation status */}
        <div className="flex flex-col gap-1.5 text-xs">
          {generationPhase && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <span className="font-medium">{generationPhase}</span>
            </div>
          )}

          <div className="flex items-center gap-2">
            {isCompiling ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />
                <span className="text-muted-foreground">Compiling...</span>
              </>
            ) : errorCount > 0 ? (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 bg-destructive/10 text-destructive border-destructive/30"
                  data-testid="badge-error-count"
                >
                  {errorCount} error{errorCount !== 1 ? "s" : ""}
                </Badge>
              </>
            ) : (
              <>
                <Zap className="h-3.5 w-3.5 text-green-500" />
                <span className="text-green-600 dark:text-green-400 font-medium">Ready</span>
              </>
            )}
          </div>

          {lastBundleTime > 0 && !isCompiling && (
            <div className="text-muted-foreground text-[11px]">
              Built in {lastBundleTime}ms
            </div>
          )}
        </div>

        {/* Streaming code size indicator */}
        {streamingCode && (
          <div className="text-[11px] text-muted-foreground border-t border-border pt-1.5">
            <div className="flex items-center justify-between">
              <span>Code size:</span>
              <span className="font-mono font-medium">
                {Math.round(streamingCode.length / 1024)}KB
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
