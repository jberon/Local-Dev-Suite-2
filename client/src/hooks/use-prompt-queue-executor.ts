import { useEffect, useRef, useCallback } from "react";
import { usePromptQueue } from "@/contexts/prompt-queue-context";

interface UsePromptQueueExecutorOptions {
  isGenerating: boolean;
  handleIntelligentGenerate: (content: string) => void;
  lastGenerationError?: string | null;
}

export function usePromptQueueExecutor({
  isGenerating,
  handleIntelligentGenerate,
  lastGenerationError,
}: UsePromptQueueExecutorOptions) {
  const queue = usePromptQueue();
  const wasGeneratingRef = useRef(false);
  const executingIdRef = useRef<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startNext = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      const next = queue.nextPending;
      if (!next || queue.paused || isGenerating) return;

      executingIdRef.current = next.id;
      queue.setStatus(next.id, "executing");

      if (next.buildMode) {
        localStorage.setItem("localforge-build-mode", next.buildMode);
      }

      handleIntelligentGenerate(next.prompt);
    }, 500);
  }, [queue.nextPending, queue.paused, isGenerating, queue.setStatus, handleIntelligentGenerate]);

  useEffect(() => {
    if (isGenerating) {
      wasGeneratingRef.current = true;
      return;
    }

    if (wasGeneratingRef.current) {
      wasGeneratingRef.current = false;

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
  }, [isGenerating, queue.paused, queue.nextPending, lastGenerationError, startNext, queue.setStatus]);
}
