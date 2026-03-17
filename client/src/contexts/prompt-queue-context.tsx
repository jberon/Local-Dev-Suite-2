import { createContext, useContext, useReducer, useCallback, useEffect, type ReactNode } from "react";

export type QueueItemStatus = "pending" | "executing" | "completed" | "failed";
export type BuildModeOverride = "quick-fix" | "build" | "deep-build" | null;

export interface QueueItem {
  id: string;
  prompt: string;
  buildMode: BuildModeOverride;
  status: QueueItemStatus;
  createdAt: number;
  error?: string;
}

interface PromptQueueState {
  items: QueueItem[];
  paused: boolean;
}

type PromptQueueAction =
  | { type: "ENQUEUE"; prompt: string; buildMode: BuildModeOverride }
  | { type: "REMOVE"; id: string }
  | { type: "REORDER"; fromIndex: number; toIndex: number }
  | { type: "EDIT_PROMPT"; id: string; prompt: string }
  | { type: "EDIT_BUILD_MODE"; id: string; buildMode: BuildModeOverride }
  | { type: "SET_STATUS"; id: string; status: QueueItemStatus; error?: string }
  | { type: "PAUSE" }
  | { type: "RESUME" }
  | { type: "CLEAR_COMPLETED" }
  | { type: "HYDRATE"; state: PromptQueueState };

function promptQueueReducer(state: PromptQueueState, action: PromptQueueAction): PromptQueueState {
  switch (action.type) {
    case "ENQUEUE": {
      const newItem: QueueItem = {
        id: `pq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prompt: action.prompt,
        buildMode: action.buildMode,
        status: "pending",
        createdAt: Date.now(),
      };
      return { ...state, items: [...state.items, newItem] };
    }
    case "REMOVE":
      return { ...state, items: state.items.filter(i => i.id !== action.id) };
    case "REORDER": {
      const items = [...state.items];
      const [moved] = items.splice(action.fromIndex, 1);
      if (moved) items.splice(action.toIndex, 0, moved);
      return { ...state, items };
    }
    case "EDIT_PROMPT":
      return {
        ...state,
        items: state.items.map(i =>
          i.id === action.id && i.status === "pending" ? { ...i, prompt: action.prompt } : i
        ),
      };
    case "EDIT_BUILD_MODE":
      return {
        ...state,
        items: state.items.map(i =>
          i.id === action.id && i.status === "pending" ? { ...i, buildMode: action.buildMode } : i
        ),
      };
    case "SET_STATUS":
      return {
        ...state,
        items: state.items.map(i =>
          i.id === action.id ? { ...i, status: action.status, error: action.error } : i
        ),
      };
    case "PAUSE":
      return { ...state, paused: true };
    case "RESUME":
      return { ...state, paused: false };
    case "CLEAR_COMPLETED":
      return { ...state, items: state.items.filter(i => i.status !== "completed" && i.status !== "failed") };
    case "HYDRATE":
      return action.state;
    default:
      return state;
  }
}

const STORAGE_KEY = "localforge-prompt-queue";

function loadFromStorage(): PromptQueueState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PromptQueueState;
      return {
        ...parsed,
        items: parsed.items.map(i => ({
          ...i,
          status: i.status === "executing" ? "pending" : i.status,
        })),
      };
    }
  } catch {
    // fall through
  }
  return { items: [], paused: false };
}

interface PromptQueueContextValue {
  items: QueueItem[];
  paused: boolean;
  pendingCount: number;
  enqueue: (prompt: string, buildMode?: BuildModeOverride) => void;
  remove: (id: string) => void;
  reorder: (fromIndex: number, toIndex: number) => void;
  editPrompt: (id: string, prompt: string) => void;
  editBuildMode: (id: string, buildMode: BuildModeOverride) => void;
  setStatus: (id: string, status: QueueItemStatus, error?: string) => void;
  pause: () => void;
  resume: () => void;
  clearCompleted: () => void;
  nextPending: QueueItem | undefined;
}

const PromptQueueContext = createContext<PromptQueueContextValue | null>(null);

export function PromptQueueProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(promptQueueReducer, undefined, loadFromStorage);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage full — non-blocking
    }
  }, [state]);

  const enqueue = useCallback((prompt: string, buildMode: BuildModeOverride = null) => {
    dispatch({ type: "ENQUEUE", prompt, buildMode });
  }, []);

  const remove = useCallback((id: string) => {
    dispatch({ type: "REMOVE", id });
  }, []);

  const reorder = useCallback((fromIndex: number, toIndex: number) => {
    dispatch({ type: "REORDER", fromIndex, toIndex });
  }, []);

  const editPrompt = useCallback((id: string, prompt: string) => {
    dispatch({ type: "EDIT_PROMPT", id, prompt });
  }, []);

  const editBuildMode = useCallback((id: string, buildMode: BuildModeOverride) => {
    dispatch({ type: "EDIT_BUILD_MODE", id, buildMode });
  }, []);

  const setStatus = useCallback((id: string, status: QueueItemStatus, error?: string) => {
    dispatch({ type: "SET_STATUS", id, status, error });
  }, []);

  const pause = useCallback(() => dispatch({ type: "PAUSE" }), []);
  const resume = useCallback(() => dispatch({ type: "RESUME" }), []);
  const clearCompleted = useCallback(() => dispatch({ type: "CLEAR_COMPLETED" }), []);

  const pendingCount = state.items.filter(i => i.status === "pending").length;
  const nextPending = state.items.find(i => i.status === "pending");

  return (
    <PromptQueueContext.Provider
      value={{
        items: state.items,
        paused: state.paused,
        pendingCount,
        enqueue,
        remove,
        reorder,
        editPrompt,
        editBuildMode,
        setStatus,
        pause,
        resume,
        clearCompleted,
        nextPending,
      }}
    >
      {children}
    </PromptQueueContext.Provider>
  );
}

export function usePromptQueue(): PromptQueueContextValue {
  const ctx = useContext(PromptQueueContext);
  if (!ctx) {
    throw new Error("usePromptQueue must be used within a PromptQueueProvider");
  }
  return ctx;
}

export function usePromptQueueSafe(): PromptQueueContextValue | null {
  return useContext(PromptQueueContext);
}
