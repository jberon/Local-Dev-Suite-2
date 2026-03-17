import { useState, useCallback, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Plus,
  Loader2,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Trash2,
  Play,
  CheckCircle2,
  Circle,
  AlertCircle,
  X,
  FileText,
  ArrowRight,
  GripVertical,
  Save,
  Pencil,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface TaskPlanStep {
  order: number;
  title: string;
  description: string;
  fileTargets: string[];
  codeHints?: string;
}

interface TaskPlanInstructions {
  summary: string;
  approach: string;
  steps: TaskPlanStep[];
  dependencies: string[];
  estimatedComplexity: string;
  risks: string[];
  acceptanceCriteria: string[];
}

interface ProjectTaskItem {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: "draft" | "planning" | "planned" | "building" | "done" | "failed";
  aiInstructions: TaskPlanInstructions | null;
  position: number;
  createdAt: number;
  updatedAt: number;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bgColor: string }> = {
  draft: { label: "Draft", color: "text-zinc-400", bgColor: "bg-zinc-500/10 border-zinc-500/20" },
  planning: { label: "Planning", color: "text-blue-400", bgColor: "bg-blue-500/10 border-blue-500/20" },
  planned: { label: "Ready", color: "text-purple-400", bgColor: "bg-purple-500/10 border-purple-500/20" },
  building: { label: "Building", color: "text-orange-400", bgColor: "bg-orange-500/10 border-orange-500/20" },
  done: { label: "Done", color: "text-emerald-400", bgColor: "bg-emerald-500/10 border-emerald-500/20" },
  failed: { label: "Failed", color: "text-red-400", bgColor: "bg-red-500/10 border-red-500/20" },
};

const COLUMN_ORDER = ["draft", "planned", "building", "done"] as const;
const COLUMN_LABELS: Record<string, string> = {
  draft: "Draft",
  planned: "Ready to Build",
  building: "In Progress",
  done: "Complete",
};

interface TaskBoardPanelProps {
  projectId: string;
}

export function TaskBoardPanel({ projectId }: TaskBoardPanelProps) {
  const { toast } = useToast();
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverTaskId, setDragOverTaskId] = useState<string | null>(null);

  const { data: tasks = [], isLoading } = useQuery<ProjectTaskItem[]>({
    queryKey: ["/api/projects", projectId, "tasks"],
    enabled: !!projectId,
    refetchInterval: 5000,
  });

  useEffect(() => {
    if (!projectId) return;

    const url = `/api/projects/${projectId}/tasks/stream`;
    const es = new EventSource(url);

    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
    };

    es.addEventListener("planning_started", refresh);
    es.addEventListener("planning_progress", refresh);
    es.addEventListener("planning_complete", refresh);
    es.addEventListener("planning_failed", refresh);

    es.onerror = () => {
      es.close();
    };

    return () => {
      es.close();
    };
  }, [projectId]);

  const createMutation = useMutation({
    mutationFn: async (data: { title: string; description?: string }) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/tasks`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
      setNewTitle("");
      setNewDescription("");
      setShowAddForm(false);
      toast({ title: "Task created" });
    },
    onError: () => {
      toast({ title: "Failed to create task", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ taskId, updates }: { taskId: string; updates: Record<string, unknown> }) => {
      const res = await apiRequest("PATCH", `/api/projects/${projectId}/tasks/${taskId}`, updates);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const res = await apiRequest("DELETE", `/api/projects/${projectId}/tasks/${taskId}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
      toast({ title: "Task deleted" });
    },
  });

  const planMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/tasks/${taskId}/plan`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
      toast({ title: "AI is drafting build instructions..." });
    },
    onError: () => {
      toast({ title: "Failed to start planning", variant: "destructive" });
    },
  });

  const startBuildMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/tasks/${taskId}/start-build`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
      toast({ title: "Build started" });
    },
    onError: (err: Error) => {
      toast({ title: "Cannot start build", description: err.message, variant: "destructive" });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async (taskIds: string[]) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/tasks/reorder`, { taskIds });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
    },
  });

  const handleCreate = useCallback(() => {
    if (!newTitle.trim()) return;
    createMutation.mutate({
      title: newTitle.trim(),
      description: newDescription.trim() || undefined,
    });
  }, [newTitle, newDescription, createMutation]);

  const handleDragStart = useCallback((taskId: string) => {
    setDraggedTaskId(taskId);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, taskId: string) => {
    e.preventDefault();
    setDragOverTaskId(taskId);
  }, []);

  const handleDragEnd = useCallback(() => {
    if (draggedTaskId && dragOverTaskId && draggedTaskId !== dragOverTaskId) {
      const taskIds = tasks
        .sort((a, b) => a.position - b.position)
        .map(t => t.id);

      const fromIdx = taskIds.indexOf(draggedTaskId);
      const toIdx = taskIds.indexOf(dragOverTaskId);

      if (fromIdx !== -1 && toIdx !== -1) {
        const newOrder = [...taskIds];
        newOrder.splice(fromIdx, 1);
        newOrder.splice(toIdx, 0, draggedTaskId);
        reorderMutation.mutate(newOrder);
      }
    }
    setDraggedTaskId(null);
    setDragOverTaskId(null);
  }, [draggedTaskId, dragOverTaskId, tasks, reorderMutation]);

  const groupedTasks = COLUMN_ORDER.reduce((acc, status) => {
    const matching = tasks.filter(t => {
      if (status === "draft") return t.status === "draft" || t.status === "planning" || t.status === "failed";
      if (status === "planned") return t.status === "planned";
      if (status === "building") return t.status === "building";
      if (status === "done") return t.status === "done";
      return false;
    });
    acc[status] = matching;
    return acc;
  }, {} as Record<string, ProjectTaskItem[]>);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12" data-testid="task-board-loading">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="task-board-panel">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            {tasks.length === 0 ? "No tasks yet" : `${tasks.length} task${tasks.length !== 1 ? "s" : ""}`}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => setShowAddForm(!showAddForm)}
          data-testid="button-add-task"
        >
          {showAddForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {showAddForm ? "Cancel" : "Add Task"}
        </Button>
      </div>

      {showAddForm && (
        <div className="rounded-xl border border-border/60 bg-card/50 p-4 space-y-3" data-testid="add-task-form">
          <Input
            placeholder="Task title"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleCreate()}
            autoFocus
            data-testid="input-task-title"
          />
          <Textarea
            placeholder="Description (optional)"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            rows={2}
            className="resize-none"
            data-testid="input-task-description"
          />
          <Button
            onClick={handleCreate}
            disabled={!newTitle.trim() || createMutation.isPending}
            size="sm"
            className="w-full gap-1.5"
            data-testid="button-submit-task"
          >
            {createMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Add Task
          </Button>
        </div>
      )}

      {tasks.length === 0 && !showAddForm && (
        <div className="flex flex-col items-center justify-center py-10 text-center" data-testid="task-board-empty">
          <FileText className="h-8 w-8 text-muted-foreground/40 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">No tasks queued</p>
          <p className="text-xs text-muted-foreground/70 mt-1 max-w-[200px]">
            Add tasks to plan and track your build queue
          </p>
        </div>
      )}

      {tasks.length > 0 && (
        <div className="space-y-4">
          {COLUMN_ORDER.map(col => {
            const colTasks = groupedTasks[col] || [];
            if (colTasks.length === 0 && col !== "draft") return null;

            return (
              <div key={col} data-testid={`column-${col}`}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    {COLUMN_LABELS[col]}
                  </span>
                  {colTasks.length > 0 && (
                    <Badge variant="secondary" className="text-[10px] h-4 min-w-[16px] justify-center px-1">
                      {colTasks.length}
                    </Badge>
                  )}
                </div>
                <div className="space-y-2">
                  {colTasks.map(task => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      projectId={projectId}
                      expanded={expandedTaskId === task.id}
                      onToggleExpand={() => setExpandedTaskId(expandedTaskId === task.id ? null : task.id)}
                      onPlan={() => planMutation.mutate(task.id)}
                      onStartBuild={() => startBuildMutation.mutate(task.id)}
                      onUpdateStatus={(status) => updateMutation.mutate({ taskId: task.id, updates: { status } })}
                      onDelete={() => deleteMutation.mutate(task.id)}
                      isPlanPending={planMutation.isPending}
                      isDragging={draggedTaskId === task.id}
                      isDragOver={dragOverTaskId === task.id}
                      onDragStart={() => handleDragStart(task.id)}
                      onDragOver={(e) => handleDragOver(e, task.id)}
                      onDragEnd={handleDragEnd}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface TaskCardProps {
  task: ProjectTaskItem;
  projectId: string;
  expanded: boolean;
  onToggleExpand: () => void;
  onPlan: () => void;
  onStartBuild: () => void;
  onUpdateStatus: (status: string) => void;
  onDelete: () => void;
  isPlanPending: boolean;
  isDragging: boolean;
  isDragOver: boolean;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragEnd: () => void;
}

function TaskCard({
  task,
  projectId,
  expanded,
  onToggleExpand,
  onPlan,
  onStartBuild,
  onUpdateStatus,
  onDelete,
  isPlanPending,
  isDragging,
  isDragOver,
  onDragStart,
  onDragOver,
  onDragEnd,
}: TaskCardProps) {
  const config = STATUS_CONFIG[task.status] || STATUS_CONFIG.draft;
  const hasInstructions = task.aiInstructions && (task.aiInstructions as TaskPlanInstructions).steps?.length > 0;

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      className={cn(
        "rounded-lg border transition-all duration-200",
        expanded ? "border-border bg-card shadow-sm" : "border-border/40 bg-card/60 hover:border-border/80",
        isDragging && "opacity-50",
        isDragOver && "border-purple-500/50 bg-purple-500/5"
      )}
      data-testid={`task-card-${task.id}`}
    >
      <div className="flex items-start gap-2 p-3">
        <div className="flex items-center gap-1 mt-0.5 shrink-0">
          <GripVertical className="h-3.5 w-3.5 text-muted-foreground/40 cursor-grab" data-testid={`drag-handle-${task.id}`} />
          <button
            onClick={onToggleExpand}
            className="text-muted-foreground hover:text-foreground transition-colors"
            data-testid={`button-expand-task-${task.id}`}
          >
            {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <StatusIcon status={task.status} />
            <span className="text-sm font-medium truncate">{task.title}</span>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0 border", config.bgColor, config.color)}>
              {config.label}
            </Badge>
            {hasInstructions && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-purple-500/20 bg-purple-500/10 text-purple-400">
                AI Plan Ready
              </Badge>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {task.status === "draft" && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={onPlan}
              disabled={isPlanPending}
              title="Generate AI build instructions"
              data-testid={`button-plan-task-${task.id}`}
            >
              {isPlanPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-purple-400" />
              )}
            </Button>
          )}
          {task.status === "planned" && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={onStartBuild}
              title="Start building"
              data-testid={`button-start-build-${task.id}`}
            >
              <Play className="h-3.5 w-3.5 text-orange-400" />
            </Button>
          )}
          {task.status === "building" && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => onUpdateStatus("done")}
              title="Mark as done"
              data-testid={`button-mark-done-${task.id}`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-red-400"
            onClick={onDelete}
            title="Delete task"
            data-testid={`button-delete-task-${task.id}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="px-3 pb-3 pt-1 border-t border-border/30 space-y-3">
          {task.description && (
            <p className="text-xs text-muted-foreground">{task.description}</p>
          )}

          {task.status === "planning" && (
            <div className="flex items-center gap-2 py-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" />
              <span className="text-xs text-blue-400">AI is drafting build instructions...</span>
            </div>
          )}

          {hasInstructions && (
            <InstructionsView
              instructions={task.aiInstructions as TaskPlanInstructions}
              taskId={task.id}
              projectId={projectId}
              editable={task.status === "planned" || task.status === "draft"}
            />
          )}

          {task.status === "failed" && (
            <div className="flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 text-red-400" />
              <span className="text-xs text-red-400">Planning failed. Click the sparkle icon to retry.</span>
              <Button
                variant="ghost"
                size="sm"
                className="text-xs h-6"
                onClick={() => onUpdateStatus("draft")}
                data-testid={`button-retry-task-${task.id}`}
              >
                Reset
              </Button>
            </div>
          )}

          {task.status === "draft" && !hasInstructions && (
            <Button
              variant="outline"
              size="sm"
              className="w-full gap-1.5 text-xs"
              onClick={onPlan}
              disabled={isPlanPending}
              data-testid={`button-plan-full-${task.id}`}
            >
              <Sparkles className="h-3 w-3" />
              Generate Build Instructions
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case "done":
      return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />;
    case "building":
      return <div className="h-3.5 w-3.5 rounded-full border-2 border-orange-500 border-t-transparent animate-spin shrink-0" />;
    case "planning":
      return <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400 shrink-0" />;
    case "planned":
      return <Sparkles className="h-3.5 w-3.5 text-purple-400 shrink-0" />;
    case "failed":
      return <AlertCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />;
    default:
      return <Circle className="h-3.5 w-3.5 text-zinc-400 shrink-0" />;
  }
}

interface InstructionsViewProps {
  instructions: TaskPlanInstructions;
  taskId: string;
  projectId: string;
  editable: boolean;
}

function InstructionsView({ instructions, taskId, projectId, editable }: InstructionsViewProps) {
  const { toast } = useToast();
  const [showSteps, setShowSteps] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editSummary, setEditSummary] = useState(instructions.summary);
  const [editApproach, setEditApproach] = useState(instructions.approach);

  const saveMutation = useMutation({
    mutationFn: async (updatedInstructions: TaskPlanInstructions) => {
      const res = await apiRequest("PATCH", `/api/projects/${projectId}/tasks/${taskId}`, {
        aiInstructions: updatedInstructions,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "tasks"] });
      setIsEditing(false);
      toast({ title: "Instructions updated" });
    },
    onError: () => {
      toast({ title: "Failed to save instructions", variant: "destructive" });
    },
  });

  const handleSave = () => {
    saveMutation.mutate({
      ...instructions,
      summary: editSummary,
      approach: editApproach,
    });
  };

  const handleCancel = () => {
    setEditSummary(instructions.summary);
    setEditApproach(instructions.approach);
    setIsEditing(false);
  };

  return (
    <div className="space-y-2" data-testid="instructions-view">
      <div className="rounded-lg bg-muted/30 p-3 space-y-2">
        {editable && (
          <div className="flex justify-end">
            {isEditing ? (
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 text-xs gap-1"
                  onClick={handleSave}
                  disabled={saveMutation.isPending}
                  data-testid="button-save-instructions"
                >
                  {saveMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                  Save
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 text-xs"
                  onClick={handleCancel}
                  data-testid="button-cancel-edit"
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-xs gap-1"
                onClick={() => setIsEditing(true)}
                data-testid="button-edit-instructions"
              >
                <Pencil className="h-3 w-3" />
                Edit
              </Button>
            )}
          </div>
        )}

        {isEditing ? (
          <>
            <Textarea
              value={editSummary}
              onChange={(e) => setEditSummary(e.target.value)}
              className="text-xs min-h-[40px] resize-none"
              placeholder="Summary"
              data-testid="input-edit-summary"
            />
            <Textarea
              value={editApproach}
              onChange={(e) => setEditApproach(e.target.value)}
              className="text-xs min-h-[40px] resize-none"
              placeholder="Approach"
              data-testid="input-edit-approach"
            />
          </>
        ) : (
          <>
            <p className="text-xs font-medium">{instructions.summary}</p>
            <p className="text-xs text-muted-foreground">{instructions.approach}</p>
          </>
        )}

        {instructions.estimatedComplexity && (
          <Badge variant="outline" className="text-[10px] px-1.5 py-0">
            {instructions.estimatedComplexity} complexity
          </Badge>
        )}
      </div>

      {instructions.steps.length > 0 && (
        <div>
          <button
            onClick={() => setShowSteps(!showSteps)}
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors mb-1.5"
            data-testid="button-toggle-steps"
          >
            {showSteps ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            {instructions.steps.length} step{instructions.steps.length !== 1 ? "s" : ""}
          </button>

          {showSteps && (
            <div className="space-y-1.5 ml-1">
              {instructions.steps.map((step, i) => (
                <div key={i} className="flex gap-2 text-xs" data-testid={`step-${i}`}>
                  <span className="text-muted-foreground shrink-0 w-4 text-right">{step.order}.</span>
                  <div className="flex-1 min-w-0">
                    <span className="font-medium">{step.title}</span>
                    <p className="text-muted-foreground mt-0.5">{step.description}</p>
                    {step.fileTargets.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {step.fileTargets.map((f, j) => (
                          <code key={j} className="text-[10px] bg-muted px-1 py-0.5 rounded">{f}</code>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {instructions.acceptanceCriteria.length > 0 && (
        <div className="space-y-1">
          <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Acceptance Criteria</span>
          <ul className="space-y-0.5">
            {instructions.acceptanceCriteria.map((c, i) => (
              <li key={i} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <ArrowRight className="h-3 w-3 shrink-0 mt-0.5" />
                {c}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
