import { useEffect, useRef, useCallback } from "react";
import type { AgentMode } from "@/components/plan-build-mode-toggle";

const SESSION_KEY = "localforge-session";
const SAVE_DEBOUNCE_MS = 5000;
const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000;

interface SessionState {
  activeProjectId: string | null;
  agentMode: string;
  timestamp: number;
}

function loadSession(): SessionState | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed: SessionState = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof parsed.timestamp !== "number"
    ) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    if (Date.now() - parsed.timestamp > SESSION_MAX_AGE_MS) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

function saveSession(state: SessionState): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(state));
  } catch {
    // silently fail (quota exceeded, etc.)
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // silently fail
  }
}

interface UseSessionPersistenceOptions {
  activeProjectId: string | null;
  agentMode: string;
}

interface UseSessionPersistenceResult {
  restoredSession: SessionState | null;
  clearSession: () => void;
}

export function useSessionPersistence(
  options: UseSessionPersistenceOptions
): UseSessionPersistenceResult {
  const { activeProjectId, agentMode } = options;
  const restoredRef = useRef<SessionState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedRef = useRef(false);

  if (!initializedRef.current) {
    restoredRef.current = loadSession();
    initializedRef.current = true;
  }

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      saveSession({
        activeProjectId,
        agentMode,
        timestamp: Date.now(),
      });
    }, SAVE_DEBOUNCE_MS);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [activeProjectId, agentMode]);

  useEffect(() => {
    return () => {
      saveSession({
        activeProjectId,
        agentMode,
        timestamp: Date.now(),
      });
    };
  }, []);

  const handleClear = useCallback(() => {
    clearSession();
  }, []);

  return {
    restoredSession: restoredRef.current,
    clearSession: handleClear,
  };
}
