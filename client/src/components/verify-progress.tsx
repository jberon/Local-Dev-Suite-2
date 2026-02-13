import { useState, useEffect, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Loader2, Circle, AlertTriangle, XCircle } from "lucide-react";

interface VerifyProgressProps {
  projectId: string;
  isActive: boolean;
  onComplete: (success: boolean) => void;
}

type StageStatus = "pending" | "active" | "done" | "failed";

interface VerifyStage {
  name: string;
  label: string;
  status: StageStatus;
  errorCount?: number;
}

interface VerifyError {
  message: string;
  file?: string;
  line?: number;
}

export function VerifyProgressIndicator({ projectId, isActive, onComplete }: VerifyProgressProps) {
  const [stages, setStages] = useState<VerifyStage[]>([
    { name: "validating", label: "Validating", status: "pending" },
    { name: "fixing", label: "Fixing", status: "pending" },
    { name: "complete", label: "Complete", status: "pending" },
  ]);
  const [iteration, setIteration] = useState(0);
  const [maxIterations, setMaxIterations] = useState(3);
  const [errors, setErrors] = useState<VerifyError[]>([]);
  const [result, setResult] = useState<"pass" | "fixing" | "failed" | null>(null);
  const [errorsExpanded, setErrorsExpanded] = useState(false);

  const resetState = useCallback(() => {
    setStages([
      { name: "validating", label: "Validating", status: "pending" },
      { name: "fixing", label: "Fixing", status: "pending" },
      { name: "complete", label: "Complete", status: "pending" },
    ]);
    setIteration(0);
    setMaxIterations(3);
    setErrors([]);
    setResult(null);
    setErrorsExpanded(false);
  }, []);

  useEffect(() => {
    if (!isActive) return;

    resetState();
    let cancelled = false;

    const runVerify = async () => {
      try {
        const response = await fetch(`/api/projects/${projectId}/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ settings: {} }),
        });

        if (!response.ok || !response.body) {
          setResult("failed");
          onComplete(false);
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const jsonStr = line.slice(6).trim();
            if (!jsonStr || jsonStr === "[DONE]") continue;

            try {
              const event = JSON.parse(jsonStr);

              if (event.type === "verify-stage") {
                const { stage, status, errorCount, iteration: iter, maxIterations: maxIter } = event;

                if (iter !== undefined) setIteration(iter);
                if (maxIter !== undefined) setMaxIterations(maxIter);

                setStages(prev => prev.map(s => {
                  if (s.name === stage) {
                    return { ...s, status: status as StageStatus, errorCount };
                  }
                  return s;
                }));

                if (status === "active" && stage === "fixing") {
                  setResult("fixing");
                }
              }

              if (event.type === "verify-error") {
                setErrors(prev => [...prev, {
                  message: event.message,
                  file: event.file,
                  line: event.line,
                }]);
              }

              if (event.type === "verify-complete") {
                const success = event.success === true;
                setResult(success ? "pass" : "failed");
                setStages(prev => prev.map(s =>
                  s.name === "complete"
                    ? { ...s, status: success ? "done" : "failed" }
                    : s
                ));
                if (!cancelled) {
                  onComplete(success);
                }
              }
            } catch {
              // skip malformed JSON
            }
          }
        }
      } catch {
        if (!cancelled) {
          setResult("failed");
          onComplete(false);
        }
      }
    };

    runVerify();

    return () => {
      cancelled = true;
    };
  }, [isActive, projectId, onComplete, resetState]);

  const getStageIcon = (status: StageStatus) => {
    switch (status) {
      case "done":
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case "active":
        return <Loader2 className="h-4 w-4 animate-spin text-primary" />;
      case "failed":
        return <XCircle className="h-4 w-4 text-destructive" />;
      default:
        return <Circle className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getResultBadge = () => {
    if (!result) return null;
    switch (result) {
      case "pass":
        return <Badge variant="outline" className="border-green-500/50 text-green-600 dark:text-green-400" data-testid="verify-result">Pass</Badge>;
      case "fixing":
        return <Badge variant="outline" className="border-yellow-500/50 text-yellow-600 dark:text-yellow-400" data-testid="verify-result">Fixing...</Badge>;
      case "failed":
        return <Badge variant="destructive" data-testid="verify-result">Failed</Badge>;
    }
  };

  if (!isActive && !result) return null;

  return (
    <Card className="p-4" data-testid="verify-progress">
      <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
        <span className="text-sm font-medium">Verify & Fix</span>
        <div className="flex items-center gap-2">
          {iteration > 0 && (
            <span className="text-xs text-muted-foreground">
              Attempt {iteration} of {maxIterations}
            </span>
          )}
          {getResultBadge()}
        </div>
      </div>

      <div className="space-y-2">
        {stages.map(stage => (
          <div
            key={stage.name}
            className={`flex items-center gap-2 ${stage.status === "pending" ? "text-muted-foreground" : ""}`}
            data-testid={`verify-stage-${stage.name}`}
          >
            {getStageIcon(stage.status)}
            <span className="text-sm">{stage.label}</span>
            {stage.errorCount !== undefined && stage.errorCount > 0 && (
              <Badge variant="secondary" className="text-[10px] h-4 px-1">
                {stage.errorCount} {stage.errorCount === 1 ? "error" : "errors"}
              </Badge>
            )}
          </div>
        ))}
      </div>

      {errors.length > 0 && (
        <details
          className="mt-3"
          open={errorsExpanded}
          onToggle={(e) => setErrorsExpanded((e.target as HTMLDetailsElement).open)}
        >
          <summary className="text-xs text-muted-foreground cursor-pointer flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" />
            {errors.length} {errors.length === 1 ? "error" : "errors"} found
          </summary>
          <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
            {errors.map((err, i) => (
              <div key={i} className="text-xs text-muted-foreground bg-muted rounded-md p-2">
                {err.file && <span className="font-mono">{err.file}{err.line ? `:${err.line}` : ""} — </span>}
                {err.message}
              </div>
            ))}
          </div>
        </details>
      )}
    </Card>
  );
}
