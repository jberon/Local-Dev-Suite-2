import { useEffect, useRef, useCallback } from "react";
import { usePromptQueue } from "@/contexts/prompt-queue-context";

const STALL_TIMEOUT_MS = 30000;

interface UsePromptQueueExecutorOptions {
  isGenerating: boolean;
  isPlanning?: boolean;
  handleIntelligentGenerate: (content: string) => void;
  lastGenerationError?: string | null;
}

export function usePromptQueueExecutor({
  isGenerating,
  isPlanning = false,
  handleIntelligentGenerate,
  lastGenerationError,
}: UsePromptQueueExecutorOptions) {
  const queue = usePromptQueue();
  const wasBusyRef = useRef(false);
  const executingIdRef = useRef<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isBusy = isGenerating || isPlanning;

  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  const startNext = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      const next = queue.nextPending;
      if (!next || queue.paused || isBusy) return;

      executingIdRef.current = next.id;
      queue.setStatus(next.id, "executing");

      if (next.buildMode) {
        localStorage.setItem("localforge-build-mode", next.buildMode);
      }

      clearStallTimer();
      stallTimerRef.current = setTimeout(() => {
        if (executingIdRef.current === next.id && !wasBusyRef.current) {
          queue.setStatus(next.id, "failed", "Generation did not start — item timed out");
          executingIdRef.current = null;
        }
      }, STALL_TIMEOUT_MS);

      handleIntelligentGenerate(next.prompt);
    }, 500);
  }, [queue.nextPending, queue.paused, isBusy, queue.setStatus, handleIntelligentGenerate, clearStallTimer]);

  useEffect(() => {
    if (isBusy) {
      wasBusyRef.current = true;
      clearStallTimer();
      return;
    }

    if (wasBusyRef.current) {
      wasBusyRef.current = false;

      if (executingIdRef.current) {
        if (lastGenerationError) {
          queue.setStatus(executingIdRef.current, "failed", lastGenerationError);
        } else {
          queue.setStatus(executingIdRef.current, "completed");
        }
        executingIdRef.current = null;
      }
    }

    if (!queue.paused && queue.nextPending) {
      startNext();
    }

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [isBusy, queue.paused, queue.nextPending, lastGenerationError, startNext, queue.setStatus, clearStallTimer]);

  useEffect(() => {
    return () => {
      clearStallTimer();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [clearStallTimer]);
}
