import { useState, useEffect } from "react";
import { queryClient } from "@/lib/queryClient";
import type { AgentJob, AgentEvent } from "@shared/agent-types";

export function useAgentSSE() {
  const [sseConnected, setSseConnected] = useState(false);

  useEffect(() => {
    let evtSource: EventSource | null = null;
    let reconnectDelay = 1000;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let closed = false;
    let disconnectedAt: number | null = null;

    const handleMessage = (e: MessageEvent) => {
      try {
        const msg = JSON.parse(e.data);
        switch (msg.type) {
          case "job:update":
            queryClient.setQueryData<AgentJob[]>(["/api/agent-queue/jobs"], (old) => {
              if (!old) return [msg.data];
              const idx = old.findIndex(j => j.id === msg.data.id);
              if (idx >= 0) { const next = [...old]; next[idx] = msg.data; return next; }
              return [msg.data, ...old];
            }); break;
          case "resource:update": queryClient.setQueryData(["/api/agent-queue/resources"], msg.data); break;
          case "event:new":
            queryClient.setQueryData<AgentEvent[]>(["/api/agent-queue/events"], (old) => {
              if (!old) return [msg.data];
              if (old.find(ev => ev.id === msg.data.id)) return old;
              return [...old, msg.data];
            }); break;
          case "stats:update": queryClient.setQueryData(["/api/agent-queue/stats"], msg.data); break;
          case "initial:state":
            if (msg.data.jobs) queryClient.setQueryData(["/api/agent-queue/jobs"], msg.data.jobs);
            if (msg.data.stats) queryClient.setQueryData(["/api/agent-queue/stats"], msg.data.stats);
            if (msg.data.resources) queryClient.setQueryData(["/api/agent-queue/resources"], msg.data.resources);
            if (msg.data.events) queryClient.setQueryData(["/api/agent-queue/events"], msg.data.events);
            break;
        }
      } catch (err) {
        console.warn("[agent-sse] SSE message parse failed (non-blocking)", err);
      }
    };

    const fetchStateSnapshot = async () => {
      try {
        const [jobsRes, statsRes, resourcesRes, eventsRes] = await Promise.all([
          fetch("/api/agent-queue/jobs"),
          fetch("/api/agent-queue/stats"),
          fetch("/api/agent-queue/resources"),
          fetch("/api/agent-queue/events?limit=50"),
        ]);
        if (jobsRes.ok) queryClient.setQueryData(["/api/agent-queue/jobs"], await jobsRes.json());
        if (statsRes.ok) queryClient.setQueryData(["/api/agent-queue/stats"], await statsRes.json());
        if (resourcesRes.ok) queryClient.setQueryData(["/api/agent-queue/resources"], await resourcesRes.json());
        if (eventsRes.ok) queryClient.setQueryData(["/api/agent-queue/events"], await eventsRes.json());
      } catch (err) {
        console.warn("[agent-sse] State snapshot fetch failed (non-blocking)", err);
      }
    };

    const startPollingFallback = () => {
      if (pollTimer) return;
      pollTimer = setInterval(fetchStateSnapshot, 5000);
    };

    const stopPollingFallback = () => {
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    };

    const connect = () => {
      if (closed) return;
      evtSource = new EventSource("/api/agent-queue/stream");
      evtSource.onopen = () => {
        setSseConnected(true);
        reconnectDelay = 1000;
        stopPollingFallback();
        if (disconnectedAt && Date.now() - disconnectedAt > 5000) {
          fetchStateSnapshot();
        }
        disconnectedAt = null;
      };
      evtSource.onmessage = handleMessage;
      evtSource.onerror = () => {
        setSseConnected(false);
        evtSource?.close();
        evtSource = null;
        if (!disconnectedAt) disconnectedAt = Date.now();
        if (disconnectedAt && Date.now() - disconnectedAt > 10000) {
          startPollingFallback();
        }
        if (!closed) {
          reconnectTimer = setTimeout(connect, reconnectDelay);
          reconnectDelay = Math.min(reconnectDelay * 2, 30000);
        }
      };
    };

    connect();
    return () => { closed = true; stopPollingFallback(); if (reconnectTimer) clearTimeout(reconnectTimer); evtSource?.close(); };
  }, []);

  return { sseConnected };
}
