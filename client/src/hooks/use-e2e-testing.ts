import { useState, useCallback } from "react";
import { apiRequest } from "@/lib/queryClient";

export interface E2ETestResult {
  testName: string;
  passed: boolean;
  duration: number;
  error?: string;
  screenshotBase64?: string;
  consoleErrors: string[];
  details: string[];
}

export interface E2ETestSuiteResult {
  suiteId: string;
  projectId: string;
  totalTests: number;
  passed: number;
  failed: number;
  skipped: number;
  duration: number;
  results: E2ETestResult[];
  completedAt: number;
  iteration: number;
}

export interface E2ETestCase {
  name: string;
  description: string;
  testCode: string;
}

interface UseE2ETestingOptions {
  projectId?: string;
}

export function useE2ETesting({ projectId }: UseE2ETestingOptions) {
  const [isRunning, setIsRunning] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [lastResult, setLastResult] = useState<E2ETestSuiteResult | null>(null);
  const [allIterations, setAllIterations] = useState<E2ETestSuiteResult[]>([]);
  const [generatedTests, setGeneratedTests] = useState<E2ETestCase[]>([]);
  const [error, setError] = useState<string | null>(null);

  const generateTests = useCallback(async (customDescription?: string) => {
    if (!projectId) return [];
    setIsGenerating(true);
    setError(null);

    try {
      const res = await apiRequest("POST", `/api/e2e-tests/${projectId}/generate`, {
        customDescription,
      });
      const data = await res.json();
      if (data.success) {
        setGeneratedTests(data.testCases);
        return data.testCases as E2ETestCase[];
      }
      throw new Error(data.error || "Failed to generate tests");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      return [];
    } finally {
      setIsGenerating(false);
    }
  }, [projectId]);

  const runTests = useCallback(async (testCases?: E2ETestCase[]) => {
    if (!projectId) return null;
    setIsRunning(true);
    setError(null);

    try {
      const res = await apiRequest("POST", `/api/e2e-tests/${projectId}/run`, {
        testCases,
        autoGenerate: !testCases || testCases.length === 0,
      });
      const data = await res.json();
      if (data.success) {
        setLastResult(data.result);
        setAllIterations([data.result]);
        return data.result as E2ETestSuiteResult;
      }
      throw new Error(data.error || "Failed to run tests");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      return null;
    } finally {
      setIsRunning(false);
    }
  }, [projectId]);

  const runWithAutofix = useCallback(async (testCases?: E2ETestCase[], maxIterations: number = 3) => {
    if (!projectId) return null;
    setIsRunning(true);
    setError(null);

    try {
      const res = await apiRequest("POST", `/api/e2e-tests/${projectId}/run-with-fix`, {
        testCases,
        autoGenerate: !testCases || testCases.length === 0,
        maxFixIterations: maxIterations,
      });
      const data = await res.json();
      if (data.success) {
        setLastResult(data.finalResult);
        setAllIterations(data.allResults || [data.finalResult]);
        return {
          finalResult: data.finalResult as E2ETestSuiteResult,
          iterations: data.iterations as number,
          fixed: data.fixed as boolean,
        };
      }
      throw new Error(data.error || "Failed to run tests with autofix");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      return null;
    } finally {
      setIsRunning(false);
    }
  }, [projectId]);

  const clearResults = useCallback(() => {
    setLastResult(null);
    setAllIterations([]);
    setError(null);
  }, []);

  return {
    isRunning,
    isGenerating,
    lastResult,
    allIterations,
    generatedTests,
    error,
    generateTests,
    runTests,
    runWithAutofix,
    clearResults,
  };
}
