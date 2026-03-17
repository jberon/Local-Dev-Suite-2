import { useState, useEffect, useRef, useCallback } from "react";
import { queryClient } from "@/lib/queryClient";
import type { AgentJob, AgentEvent } from "@shared/agent-types";

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

export function useAgentRealtime(jobs: AgentJob[], notificationsEnabled: boolean) {
  const [sseConnected, setSseConnected] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(() => {
    try { return localStorage.getItem("agent-audio-enabled") === "true"; } catch { return false; }
  });
  const prevJobsRef = useRef<AgentJob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const getAudioContext = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext!)();
    }
    if (audioCtxRef.current.state === "suspended") { audioCtxRef.current.resume(); }
    return audioCtxRef.current;
  }, []);

  const playCompletionSound = useCallback(() => {
    if (!audioEnabled) return;
    try {
      const ctx = getAudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.12);
      osc.frequency.setValueAtTime(1046.50, ctx.currentTime + 0.24);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
      osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.5);
    } catch {
      // Web Audio API may fail on some browsers; sound is non-critical
    }
  }, [audioEnabled, getAudioContext]);

  const toggleAudio = useCallback(() => {
    getAudioContext();
    setAudioEnabled(prev => { const next = !prev; try { localStorage.setItem("agent-audio-enabled", String(next)); } catch { /* localStorage write is non-critical */ } return next; });
  }, [getAudioContext]);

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
        console.warn("[agent-realtime] SSE message parse failed (non-blocking)", err);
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
        console.warn("[agent-realtime] State snapshot fetch failed (non-blocking)", err);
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

  useEffect(() => {
    if (prevJobsRef.current.length === 0) { prevJobsRef.current = jobs; return; }
    for (const job of jobs) {
      const prev = prevJobsRef.current.find(j => j.id === job.id);
      if (prev && prev.status === "running" && job.status === "completed") {
        playCompletionSound();
        if (notificationsEnabled) { try { new Notification("Agent Completed", { body: `"${job.projectName}" finished building`, icon: "/favicon.ico" }); } catch { /* Notification API may be blocked */ } }
      }
    }
    prevJobsRef.current = jobs;
  }, [jobs, notificationsEnabled, playCompletionSound]);

  return { sseConnected, audioEnabled, toggleAudio };
}

export function useNotifications() {
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  useEffect(() => { if ("Notification" in window && Notification.permission === "granted") setNotificationsEnabled(true); }, []);

  const toggleNotifications = useCallback(async () => {
    if (!("Notification" in window)) return;
    if (Notification.permission === "granted") { setNotificationsEnabled(prev => !prev); }
    else if (Notification.permission !== "denied") { const result = await Notification.requestPermission(); if (result === "granted") setNotificationsEnabled(true); }
  }, []);

  return { notificationsEnabled, toggleNotifications };
}
