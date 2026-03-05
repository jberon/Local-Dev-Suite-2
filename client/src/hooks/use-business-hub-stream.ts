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
  onEventRef.current = onEvent;

  const connect = useCallback(() => {
    if (!projectId || !enabled) return;

    const es = new EventSource(`/api/projects/${projectId}/business-hub/stream`);
    eventSourceRef.current = es;

    es.onopen = () => setConnected(true);
    es.onerror = () => {
      setConnected(false);
      es.close();
      setTimeout(() => connect(), 3000);
    };

    const handleEvent = (type: string) => (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        const event: BusinessHubEvent = { type, data, timestamp: Date.now() };
        setEvents(prev => [...prev.slice(-100), event]);
        onEventRef.current?.(event);
      } catch {}
    };

    const eventTypes = [
      "iteration_start", "phase_change", "executive_working", "executive_complete",
      "deliverable_created", "budget_update", "iteration_complete", "complete",
      "stopped", "phase_error",
    ];
    eventTypes.forEach(type => es.addEventListener(type, handleEvent(type)));

    return () => {
      es.close();
      setConnected(false);
    };
  }, [projectId, enabled]);

  useEffect(() => {
    const cleanup = connect();
    return () => cleanup?.();
  }, [connect]);

  const clearEvents = useCallback(() => setEvents([]), []);

  return { events, connected, clearEvents };
}
