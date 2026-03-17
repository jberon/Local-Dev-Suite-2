import { useEffect, useCallback, useRef, useState } from "react";

export interface BusinessHubEvent {
  type: string;
  data: Record<string, unknown>;
  timestamp: number;
}

interface UseBusinessHubStreamOptions {
  projectId: string | undefined;
  enabled: boolean;
  onEvent?: (event: BusinessHubEvent) => void;
}

export function useBusinessHubStream({ projectId, enabled, onEvent }: UseBusinessHubStreamOptions) {
  const [events, setEvents] = useState<BusinessHubEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);
  const onEventRef = useRef(onEvent);
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  onEventRef.current = onEvent;

  const connect = useCallback(() => {
    if (!projectId || !enabled) return;

    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const es = new EventSource(`/api/projects/${projectId}/business-hub/stream`);
    eventSourceRef.current = es;

    es.onopen = () => {
      setConnected(true);
      retryCountRef.current = 0;
    };

    es.onerror = () => {
      setConnected(false);
      es.close();
      eventSourceRef.current = null;

      const backoff = Math.min(1000 * Math.pow(2, retryCountRef.current), 30000);
      retryCountRef.current++;
      retryTimerRef.current = setTimeout(() => connect(), backoff);
    };

    const handleEvent = (type: string) => (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        const event: BusinessHubEvent = { type, data, timestamp: Date.now() };
        setEvents(prev => [...prev.slice(-200), event]);
        onEventRef.current?.(event);
      } catch (err) {
        console.warn("[business-hub] SSE event parse failed (non-blocking)", err);
      }
    };

    const eventTypes = [
      "iteration_start", "phase_change", "executive_working", "executive_complete",
      "deliverable_created", "budget_update", "iteration_complete", "complete",
      "stopped", "phase_error", "budget_exhausted",
    ];
    eventTypes.forEach(type => es.addEventListener(type, handleEvent(type)));
  }, [projectId, enabled]);

  useEffect(() => {
    connect();
    return () => {
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      setConnected(false);
    };
  }, [connect]);

  const clearEvents = useCallback(() => setEvents([]), []);

  return { events, connected, clearEvents };
}
