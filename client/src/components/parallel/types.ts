export interface ModelSlot {
  id: string;
  model: string;
  endpoint: string;
  role: "planner" | "builder" | "reviewer" | "any";
  busy: boolean;
  currentTask: string | null;
  completedTasks: number;
  totalTokensUsed: number;
  avgLatencyMs: number;
  lastUsedAt: number;
}

export interface PoolStats {
  totalSlots: number;
  busySlots: number;
  availableSlots: number;
  models: Array<{
    model: string;
    endpoint: string;
    totalSlots: number;
    busySlots: number;
    avgLatencyMs: number;
    completedTasks: number;
  }>;
  throughput: {
    tasksPerMinute: number;
    tokensPerMinute: number;
  };
}

export interface WorkStream {
  id: string;
  type: "build" | "plan" | "quality" | "file";
  slotId: string | null;
  model: string;
  chunkId: string;
  chunkTitle: string;
  status: "queued" | "running" | "completed" | "failed";
  startedAt: number | null;
  completedAt: number | null;
  tokensUsed: number;
  error: string | null;
}

export interface ParallelConfig {
  enabled: boolean;
  maxConcurrentChunks: number;
  enableLookahead: boolean;
  enableParallelFiles: boolean;
  enableConcurrentQuality: boolean;
  lookaheadDepth: number;
  qualityCheckThreshold: number;
}

export interface ExecutionState {
  pipelineId: string;
  activeStreams: WorkStream[];
  completedStreams: WorkStream[];
  lookaheadQueue: Array<{ chunkId: string; chunkTitle: string; ready: boolean }>;
  qualityQueue: Array<{ chunkId: string; status: string }>;
  poolStats: PoolStats;
  speedup: number;
  wallClockMs: number;
  totalCpuMs: number;
}

export const ROLE_COLORS: Record<string, string> = {
  planner: "text-blue-500",
  builder: "text-green-500",
  reviewer: "text-amber-500",
  any: "text-muted-foreground",
};

export const STREAM_TYPE_COLORS: Record<string, string> = {
  build: "text-green-500",
  plan: "text-blue-500",
  quality: "text-amber-500",
  file: "text-purple-500",
};

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

export function truncateModel(model: string): string {
  if (model.length <= 30) return model;
  return model.slice(0, 27) + "...";
}

export interface DAGTaskNode {
  id: string;
  title: string;
  type: string;
  status: "pending" | "blocked" | "in_progress" | "completed" | "failed" | "skipped";
  depth: number;
  parallelGroup: number;
  complexity: string;
  runningMs?: number;
  error?: string;
}

export interface DAGEdge {
  from: string;
  to: string;
  type: string;
}

export interface DAGGroup {
  index: number;
  nodeIds: string[];
}

export interface DAGMetrics {
  maxParallelism: number;
  criticalPathLength: number;
  estimatedSpeedup: number;
}

export interface ParallelDAGState {
  taskId: string;
  nodes: DAGTaskNode[];
  edges: DAGEdge[];
  groups: DAGGroup[];
  metrics: DAGMetrics;
  wallClockMs: number;
  totalCpuMs: number;
  status: "pending" | "running" | "completed" | "failed";
}

export interface SchedulerEvent {
  type: string;
  taskId: string;
  subtaskId?: string;
  subtaskTitle?: string;
  parallelGroup?: number;
  progress?: {
    total: number;
    completed: number;
    failed: number;
    inProgress: number;
    activeSubtasks: string[];
  };
  error?: string;
  timestamp: number;
}
