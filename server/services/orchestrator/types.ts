import { llmSettingsSchema } from "@shared/schema";
import { z } from "zod";

export type PlannerMode = "planning" | "design" | "review";

export type LLMSettings = z.infer<typeof llmSettingsSchema>;

export interface OrchestratorTask {
  id: string;
  title: string;
  description: string;
  type: "plan" | "build" | "fix" | "search" | "validate" | "review";
  status: "pending" | "in_progress" | "completed" | "failed";
  result?: string;
  error?: string;
}

export type QualityProfile = "prototype" | "demo" | "production";

export interface OrchestratorPlan {
  summary: string;
  tasks: OrchestratorTask[];
  architecture?: string;
  qualityProfile: QualityProfile;
  stackProfile?: string;
  designNotes?: string;
  searchQueries?: string[];
}

export interface ReviewSummary {
  summary: string;
  strengths: string[];
  issues: Array<{
    severity: "high" | "medium" | "low";
    file?: string;
    description: string;
  }>;
  recommendations: string[];
}

export interface OrchestratorState {
  phase: "planning" | "designing" | "searching" | "building" | "validating" | "fixing" | "reviewing" | "complete" | "failed";
  plan?: OrchestratorPlan;
  currentTaskIndex: number;
  generatedCode: string;
  validationErrors: string[];
  fixAttempts: number;
  maxFixAttempts: number;
  webSearchResults: string;
  messages: Array<{ role: "planner" | "builder" | "system"; content: string }>;
  reviewSummary?: ReviewSummary;
}

export type OrchestratorEvent = 
  | { type: "phase_change"; phase: OrchestratorState["phase"]; message: string }
  | { type: "task_start"; task: OrchestratorTask }
  | { type: "task_complete"; task: OrchestratorTask }
  | { type: "tasks_updated"; tasks: OrchestratorTask[]; completedCount: number; totalCount: number }
  | { type: "parallel_dag_update"; dagState: { taskId: string; nodes: Array<{ id: string; title: string; type: string; status: string; depth: number; parallelGroup: number; complexity: string; runningMs?: number; error?: string }>; edges: Array<{ from: string; to: string; type: string }>; groups: Array<{ index: number; nodeIds: string[] }>; metrics: { maxParallelism: number; criticalPathLength: number; estimatedSpeedup: number }; wallClockMs: number; totalCpuMs: number; status: string } }
  | { type: "thinking"; model: "planner" | "builder" | "web_search"; content: string }
  | { type: "code_chunk"; content: string }
  | { type: "search"; query: string }
  | { type: "search_result"; query: string; resultCount: number }
  | { type: "validation"; valid: boolean; errors: string[] }
  | { type: "fix_attempt"; attempt: number; maxAttempts: number }
  | { type: "generation_retry"; attempt: number; maxRetries: number; failureType: string; adjustment: string; temperatureChange?: string; modelChange?: string }
  | { type: "review"; summary: string; issueCount: number; severityCounts: { high: number; medium: number; low: number } }
  | { type: "complete"; code: string; summary: string; reviewSummary?: ReviewSummary }
  | { type: "status"; message: string }
  | { type: "error"; message: string }
  | { type: "preflight_check"; status: "running" | "passed" | "failed" | "fixed" | "skipped"; durationMs?: number; warnings?: string[]; errors?: Array<{ type: string; message: string; suggestion?: string }>; fixCount?: number };
