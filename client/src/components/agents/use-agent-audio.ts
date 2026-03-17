import { useState, useEffect, useRef, useCallback } from "react";
import type { AgentJob } from "@shared/agent-types";

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

export function useAgentAudio(jobs: AgentJob[]) {
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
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

  useEffect(() => { if ("Notification" in window && Notification.permission === "granted") setNotificationsEnabled(true); }, []);

  const toggleNotifications = useCallback(async () => {
    if (!("Notification" in window)) return;
    if (Notification.permission === "granted") { setNotificationsEnabled(prev => !prev); }
    else if (Notification.permission !== "denied") { const result = await Notification.requestPermission(); if (result === "granted") setNotificationsEnabled(true); }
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

  return {
    audioEnabled,
    notificationsEnabled,
    toggleAudio,
    toggleNotifications,
  };
}
