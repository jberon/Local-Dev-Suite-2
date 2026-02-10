export interface GenerationStatus {
  projectId: string;
  status: "generating" | "idle" | "error" | "completed";
  phase: string | null;
  startedAt: number | null;
  completedAt: number | null;
  prompt: string | null;
  error: string | null;
}

export interface ProjectSummary {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  fileCount: number;
  hasCode: boolean;
}

export type SortField = "updatedAt" | "name" | "createdAt";
export type SortOrder = "asc" | "desc";
export type ViewMode = "grid" | "list";
export type FilterStatus = "all" | "generating" | "has-code" | "empty";
