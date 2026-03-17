import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Play,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  Image,
  RefreshCw,
  Loader2,
  Beaker,
} from "lucide-react";
import type { E2ETestSuiteResult, E2ETestResult } from "@/hooks/use-e2e-testing";

interface E2ETestResultsPanelProps {
  isRunning: boolean;
  isGenerating: boolean;
  lastResult: E2ETestSuiteResult | null;
  allIterations: E2ETestSuiteResult[];
  error: string | null;
  onRunTests: () => void;
  onRunWithAutofix: () => void;
  onClear: () => void;
  hasDevServer: boolean;
}

export function E2ETestResultsPanel({
  isRunning,
  isGenerating,
  lastResult,
  allIterations,
  error,
  onRunTests,
  onRunWithAutofix,
  onClear,
  hasDevServer,
}: E2ETestResultsPanelProps) {
  const [expandedTests, setExpandedTests] = useState<Set<string>>(new Set());
  const [showScreenshot, setShowScreenshot] = useState<string | null>(null);
  const [activeIteration, setActiveIteration] = useState<number | null>(null);

  const displayResult = activeIteration !== null
    ? allIterations[activeIteration] || lastResult
    : lastResult;

  const toggleExpanded = (testName: string) => {
    setExpandedTests(prev => {
      const next = new Set(prev);
      if (next.has(testName)) {
        next.delete(testName);
      } else {
        next.add(testName);
      }
      return next;
    });
  };

  return (
    <div className="flex flex-col h-full" data-testid="e2e-test-results-panel">
      <div className="flex items-center justify-between p-3 border-b bg-card">
        <div className="flex items-center gap-2">
          <Beaker className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">E2E Tests</span>
          {displayResult && (
            <div className="flex items-center gap-1.5 ml-2">
              <Badge variant="outline" className="text-xs gap-1 text-green-600 border-green-200 bg-green-50 dark:bg-green-950 dark:border-green-800">
                <CheckCircle2 className="h-3 w-3" />
                {displayResult.passed}
              </Badge>
              {displayResult.failed > 0 && (
                <Badge variant="outline" className="text-xs gap-1 text-red-600 border-red-200 bg-red-50 dark:bg-red-950 dark:border-red-800">
                  <XCircle className="h-3 w-3" />
                  {displayResult.failed}
                </Badge>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {displayResult && (
            <Button
              size="sm"
              variant="ghost"
              onClick={onClear}
              className="h-7 text-xs"
              data-testid="button-clear-e2e-results"
            >
              Clear
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={onRunTests}
            disabled={isRunning || isGenerating || !hasDevServer}
            className="h-7 text-xs gap-1"
            data-testid="button-run-e2e-tests"
          >
            {isRunning ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Play className="h-3 w-3" />
            )}
            Run
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onRunWithAutofix}
            disabled={isRunning || isGenerating || !hasDevServer}
            className="h-7 text-xs gap-1"
            data-testid="button-run-e2e-autofix"
          >
            {isRunning ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
            Run + Fix
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {!hasDevServer && !displayResult && (
          <div className="flex flex-col items-center justify-center h-full p-6 text-center">
            <AlertTriangle className="h-8 w-8 text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">
              Start a local build to run E2E tests
            </p>
          </div>
        )}

        {isRunning && (
          <div className="flex flex-col items-center justify-center p-6 text-center" data-testid="e2e-running-indicator">
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
            <p className="text-sm text-muted-foreground">
              {isGenerating ? "Generating test cases..." : "Running E2E tests..."}
            </p>
          </div>
        )}

        {error && (
          <div className="p-3 m-3 rounded-md bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800" data-testid="e2e-error-message">
            <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
          </div>
        )}

        {allIterations.length > 1 && (
          <div className="flex items-center gap-1 p-2 border-b overflow-x-auto">
            {allIterations.map((iter, idx) => (
              <Button
                key={idx}
                size="sm"
                variant={activeIteration === idx || (activeIteration === null && idx === allIterations.length - 1) ? "default" : "ghost"}
                className="h-6 text-xs px-2 shrink-0"
                onClick={() => setActiveIteration(idx)}
                data-testid={`button-iteration-${idx}`}
              >
                Run {idx + 1}
                {iter.failed === 0 ? (
                  <CheckCircle2 className="h-3 w-3 ml-1 text-green-400" />
                ) : (
                  <XCircle className="h-3 w-3 ml-1 text-red-400" />
                )}
              </Button>
            ))}
          </div>
        )}

        {displayResult && !isRunning && (
          <div className="p-2">
            <div className="flex items-center justify-between px-2 py-1.5 mb-2 rounded bg-muted/50">
              <span className="text-xs text-muted-foreground">
                {displayResult.totalTests} tests in {(displayResult.duration / 1000).toFixed(1)}s
              </span>
              <span className="text-xs text-muted-foreground">
                {new Date(displayResult.completedAt).toLocaleTimeString()}
              </span>
            </div>

            <div className="space-y-1">
              {displayResult.results.map((test, idx) => (
                <TestResultRow
                  key={`${test.testName}-${idx}`}
                  test={test}
                  isExpanded={expandedTests.has(test.testName)}
                  onToggle={() => toggleExpanded(test.testName)}
                  onShowScreenshot={(base64) => setShowScreenshot(base64)}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {showScreenshot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
          onClick={() => setShowScreenshot(null)}
          data-testid="screenshot-overlay"
        >
          <div className="max-w-4xl max-h-[80vh] overflow-auto rounded-lg shadow-xl bg-background p-2" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-2 px-2">
              <span className="text-sm font-medium">Failure Screenshot</span>
              <Button size="sm" variant="ghost" onClick={() => setShowScreenshot(null)} data-testid="button-close-screenshot">
                Close
              </Button>
            </div>
            <img
              src={`data:image/png;base64,${showScreenshot}`}
              alt="Test failure screenshot"
              className="max-w-full rounded border"
              data-testid="img-failure-screenshot"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function TestResultRow({
  test,
  isExpanded,
  onToggle,
  onShowScreenshot,
}: {
  test: E2ETestResult;
  isExpanded: boolean;
  onToggle: () => void;
  onShowScreenshot: (base64: string) => void;
}) {
  return (
    <div
      className={`rounded border ${
        test.passed
          ? "border-green-200 dark:border-green-800"
          : "border-red-200 dark:border-red-800"
      }`}
      data-testid={`test-result-${test.testName.replace(/\s+/g, "-").toLowerCase()}`}
    >
      <button
        className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-muted/50 transition-colors"
        onClick={onToggle}
        data-testid={`button-toggle-test-${test.testName.replace(/\s+/g, "-").toLowerCase()}`}
      >
        {test.passed ? (
          <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
        ) : (
          <XCircle className="h-4 w-4 text-red-600 shrink-0" />
        )}
        <span className="text-sm flex-1 truncate">{test.testName}</span>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {test.duration}ms
          </span>
          {test.screenshotBase64 && (
            <Button
              size="sm"
              variant="ghost"
              className="h-6 w-6 p-0"
              onClick={(e) => {
                e.stopPropagation();
                onShowScreenshot(test.screenshotBase64!);
              }}
              data-testid="button-view-screenshot"
            >
              <Image className="h-3 w-3" />
            </Button>
          )}
          {isExpanded ? (
            <ChevronDown className="h-3 w-3 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-3 w-3 text-muted-foreground" />
          )}
        </div>
      </button>

      {isExpanded && (
        <div className="px-3 pb-2 border-t space-y-2">
          {test.error && (
            <div className="mt-2 p-2 rounded bg-red-50 dark:bg-red-950 text-xs">
              <p className="font-medium text-red-700 dark:text-red-300 mb-1">Error:</p>
              <pre className="whitespace-pre-wrap text-red-600 dark:text-red-400 font-mono">{test.error}</pre>
            </div>
          )}

          {test.consoleErrors.length > 0 && (
            <div className="mt-2 p-2 rounded bg-orange-50 dark:bg-orange-950 text-xs">
              <p className="font-medium text-orange-700 dark:text-orange-300 mb-1">
                Console Errors ({test.consoleErrors.length}):
              </p>
              {test.consoleErrors.map((err, i) => (
                <p key={i} className="text-orange-600 dark:text-orange-400 font-mono truncate">{err}</p>
              ))}
            </div>
          )}

          {test.details.length > 0 && (
            <div className="mt-2 text-xs space-y-0.5">
              <p className="font-medium text-muted-foreground mb-1">Steps:</p>
              {test.details.map((detail, i) => (
                <p key={i} className="text-muted-foreground pl-2 border-l-2 border-muted">
                  {detail}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
