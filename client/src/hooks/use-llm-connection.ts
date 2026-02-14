import { useState, useCallback, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";

interface UseLLMConnectionOptions {
  endpoint: string;
  model?: string;
  pollInterval?: number;
}

interface QueueStatus {
  pending: number;
  active: number;
  maxQueueSize?: number;
  utilizationPercent?: number;
  isOverloaded?: boolean;
  isFull?: boolean;
}

interface ConnectionHealth {
  isHealthy: boolean;
  consecutiveFailures: number;
  lastError?: string;
}

interface Telemetry {
  avgTokensPerSecond: number;
  lastTokensPerSecond: number;
  warnings: string[];
}

interface TestModeData {
  available: boolean;
  active: boolean;
  connected: boolean;
  model?: string;
}

interface UseLLMConnectionReturn {
  isConnected: boolean | null;
  loadedModel: string | null;
  availableModels: string[];
  queueStatus: QueueStatus | null;
  health: ConnectionHealth | null;
  telemetry: Telemetry | null;
  isChecking: boolean;
  testModeActive: boolean;
  testModeConnected: boolean;
  checkConnection: () => Promise<void>;
}

export function useLLMConnection({
  endpoint,
  model,
  pollInterval = 30000,
}: UseLLMConnectionOptions): UseLLMConnectionReturn {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [loadedModel, setLoadedModel] = useState<string | null>(null);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [queueStatus, setQueueStatus] = useState<QueueStatus | null>(null);
  const [health, setHealth] = useState<ConnectionHealth | null>(null);
  const [telemetry, setTelemetry] = useState<Telemetry | null>(null);
  const [isCheckingLlm, setIsCheckingLlm] = useState(false);
  const prevTestModeRef = useRef<boolean | undefined>(undefined);

  const safeInterval = pollInterval > 0 ? pollInterval : false;

  const { data: testModeData, isFetching: isFetchingTestMode, refetch: refetchTestMode } = useQuery<TestModeData>({
    queryKey: ["/api/llm/test-mode/status"],
    refetchInterval: safeInterval,
    staleTime: 5000,
  });

  const testModeActive = testModeData?.active ?? false;
  const testModeConnected = testModeData?.connected ?? false;
  const isTestModeHandling = testModeActive && testModeConnected;

  useEffect(() => {
    if (testModeData?.active && testModeData?.connected) {
      setIsConnected(true);
      setLoadedModel(testModeData.model || "gpt-4o-mini");
      setAvailableModels([testModeData.model || "gpt-4o-mini"]);
      setQueueStatus(null);
      setHealth({ isHealthy: true, consecutiveFailures: 0 });
      setTelemetry(null);
    }
  }, [testModeData]);

  const fetchLlmStatus = useCallback(async () => {
    setIsCheckingLlm(true);
    try {
      const response = await fetch("/api/llm/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      const data = await response.json();
      setIsConnected(data.connected);

      if (data.connected && data.models?.length > 0) {
        setAvailableModels(data.models);
        const activeModel = model || data.models[0];
        setLoadedModel(activeModel);
      } else {
        setAvailableModels([]);
        setLoadedModel(null);
      }

      if (data.queueStatus) {
        setQueueStatus(data.queueStatus);
      }
      if (data.health) {
        setHealth(data.health);
      }
      if (data.telemetry) {
        setTelemetry({
          avgTokensPerSecond: data.telemetry.avgTokensPerSecond,
          lastTokensPerSecond: data.telemetry.lastTokensPerSecond,
          warnings: data.telemetry.warnings || [],
        });
      }
    } catch {
      setIsConnected(false);
      setAvailableModels([]);
      setLoadedModel(null);
      setQueueStatus(null);
      setHealth(null);
      setTelemetry(null);
    } finally {
      setIsCheckingLlm(false);
    }
  }, [endpoint, model]);

  useEffect(() => {
    if (isTestModeHandling) return;

    const wasTestMode = prevTestModeRef.current;
    prevTestModeRef.current = isTestModeHandling;

    if (wasTestMode === true) {
      fetchLlmStatus();
    }

    if (wasTestMode === undefined) {
      fetchLlmStatus();
    }

    if (!safeInterval) return;
    const interval = setInterval(fetchLlmStatus, safeInterval as number);
    return () => clearInterval(interval);
  }, [fetchLlmStatus, safeInterval, isTestModeHandling]);

  useEffect(() => {
    prevTestModeRef.current = isTestModeHandling;
  }, [isTestModeHandling]);

  const checkConnection = useCallback(async () => {
    const { data } = await refetchTestMode();
    if (data?.active && data?.connected) return;
    await fetchLlmStatus();
  }, [refetchTestMode, fetchLlmStatus]);

  return {
    isConnected,
    loadedModel,
    availableModels,
    queueStatus,
    health,
    telemetry,
    isChecking: isFetchingTestMode || isCheckingLlm,
    testModeActive,
    testModeConnected,
    checkConnection,
  };
}
