import { useState, useRef, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Target,
  Plus,
  Trash2,
  Circle,
  Clock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Loader2,
  StickyNote,
  Flag,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface Goal {
  id: string;
  hubId: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  sourceDeliverableId: string | null;
  notes: string | null;
  createdAt: number;
  updatedAt: number;
}

interface GoalSummary {
  total: number;
  complete: number;
  inProgress: number;
  notStarted: number;
  progressPercent: number;
}

interface GoalTrackerProps {
  projectId: string;
}

const STATUS_CONFIG: Record<string, { icon: typeof Circle; color: string; label: string; bg: string }> = {
  not_started: { icon: Circle, color: "text-muted-foreground", label: "Not Started", bg: "bg-muted/50" },
  in_progress: { icon: Clock, color: "text-amber-500", label: "In Progress", bg: "bg-amber-500/10" },
  complete: { icon: CheckCircle2, color: "text-emerald-500", label: "Complete", bg: "bg-emerald-500/10" },
};

const PRIORITY_CONFIG: Record<string, { color: string; label: string }> = {
  low: { color: "text-blue-500 border-blue-500/30", label: "Low" },
  medium: { color: "text-amber-500 border-amber-500/30", label: "Medium" },
  high: { color: "text-red-500 border-red-500/30", label: "High" },
};

const STATUS_ORDER: string[] = ["not_started", "in_progress", "complete"];

function NotesEditor({ goalId, initialNotes, onSave }: { goalId: string; initialNotes: string; onSave: (goalId: string, notes: string) => void }) {
  const [notes, setNotes] = useState(initialNotes);
  return (
    <div className="space-y-1.5">
      <label className="text-xs text-muted-foreground">Notes</label>
      <Textarea
        placeholder="Add notes..."
        value={notes}
        onChange={(e) => {
          setNotes(e.target.value);
          onSave(goalId, e.target.value);
        }}
        className="rounded-lg text-xs min-h-[50px]"
        data-testid={`input-notes-${goalId}`}
      />
    </div>
  );
}

export function GoalTracker({ projectId }: GoalTrackerProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPriority, setNewPriority] = useState("medium");

  const { data, isLoading } = useQuery<{ goals: Goal[]; summary: GoalSummary }>({
    queryKey: ["/api/projects", projectId, "business-hub", "goals"],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/business-hub/goals`);
      return res.json();
    },
    enabled: !!projectId,
    refetchInterval: 15000,
  });

  const createMutation = useMutation({
    mutationFn: async (goal: { title: string; description?: string; priority: string }) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/business-hub/goals`, goal);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "business-hub", "goals"] });
      setNewTitle("");
      setNewDescription("");
      setNewPriority("medium");
      setShowAddForm(false);
      toast({ title: "Goal added" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ goalId, updates }: { goalId: string; updates: Record<string, unknown> }) => {
      const res = await apiRequest("PATCH", `/api/projects/${projectId}/business-hub/goals/${goalId}`, updates);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "business-hub", "goals"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (goalId: string) => {
      const res = await apiRequest("DELETE", `/api/projects/${projectId}/business-hub/goals/${goalId}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "business-hub", "goals"] });
      toast({ title: "Goal removed" });
    },
  });

  const extractMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/business-hub/goals/extract`);
      return res.json();
    },
    onSuccess: (data: { extracted: number }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "business-hub", "goals"] });
      toast({ title: data.extracted > 0 ? `Extracted ${data.extracted} goals` : "No new goals found" });
    },
  });

  const goals = data?.goals || [];
  const summary = data?.summary || { total: 0, complete: 0, inProgress: 0, notStarted: 0, progressPercent: 0 };

  const notesTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debouncedNoteUpdate = useCallback((goalId: string, notes: string) => {
    if (notesTimerRef.current) clearTimeout(notesTimerRef.current);
    notesTimerRef.current = setTimeout(() => {
      updateMutation.mutate({ goalId, updates: { notes } });
    }, 600);
  }, [updateMutation]);

  const handleStatusCycle = (goal: Goal) => {
    const currentIdx = STATUS_ORDER.indexOf(goal.status);
    const nextStatus = STATUS_ORDER[(currentIdx + 1) % STATUS_ORDER.length];
    updateMutation.mutate({ goalId: goal.id, updates: { status: nextStatus } });
  };

  const handleSubmitGoal = () => {
    if (!newTitle.trim()) return;
    createMutation.mutate({
      title: newTitle.trim(),
      description: newDescription.trim() || undefined,
      priority: newPriority,
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="space-y-4 p-1">
        {summary.total > 0 && (
          <Card data-testid="card-goal-progress">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Goal Progress</span>
                <span className="text-sm text-muted-foreground">
                  {summary.complete} of {summary.total} complete
                </span>
              </div>
              <Progress value={summary.progressPercent} className="h-2" data-testid="progress-goals" />
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Circle className="h-3 w-3" /> {summary.notStarted} pending
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3 text-amber-500" /> {summary.inProgress} active
                </span>
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 text-emerald-500" /> {summary.complete} done
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={() => setShowAddForm(!showAddForm)}
            data-testid="button-add-goal"
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Add Goal
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={() => extractMutation.mutate()}
            disabled={extractMutation.isPending}
            data-testid="button-extract-goals"
          >
            {extractMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 mr-1" />
            )}
            Extract from Deliverables
          </Button>
        </div>

        {showAddForm && (
          <Card className="animate-in fade-in" data-testid="form-add-goal">
            <CardContent className="p-3 space-y-2.5">
              <Input
                placeholder="Goal title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="rounded-lg text-sm"
                autoFocus
                data-testid="input-goal-title"
              />
              <Textarea
                placeholder="Description (optional)"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                className="rounded-lg text-sm min-h-[60px]"
                data-testid="input-goal-description"
              />
              <div className="flex items-center gap-2">
                <Select value={newPriority} onValueChange={setNewPriority}>
                  <SelectTrigger className="h-8 w-28 text-xs rounded-lg" data-testid="select-goal-priority">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex-1" />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { setShowAddForm(false); setNewTitle(""); setNewDescription(""); }}
                  data-testid="button-cancel-goal"
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSubmitGoal}
                  disabled={!newTitle.trim() || createMutation.isPending}
                  data-testid="button-save-goal"
                >
                  {createMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Save"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {goals.length === 0 && !showAddForm && (
          <div className="text-center py-8 text-sm text-muted-foreground">
            <Target className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No goals yet</p>
            <p className="text-xs mt-1">Add goals manually or extract them from deliverables</p>
          </div>
        )}

        <div className="space-y-1.5">
          {goals.map((goal) => {
            const isExpanded = expandedGoalId === goal.id;
            const statusConfig = STATUS_CONFIG[goal.status] || STATUS_CONFIG.not_started;
            const StatusIcon = statusConfig.icon;
            const priorityConfig = PRIORITY_CONFIG[goal.priority] || PRIORITY_CONFIG.medium;

            return (
              <Card
                key={goal.id}
                className={`overflow-hidden transition-colors duration-200 ${goal.status === "complete" ? "opacity-60" : ""}`}
                data-testid={`goal-${goal.id}`}
              >
                <div className="flex items-center gap-2 p-3">
                  <button
                    className={`shrink-0 p-1 rounded-lg transition-colors duration-200 hover:bg-muted ${statusConfig.bg}`}
                    onClick={() => handleStatusCycle(goal)}
                    title={`Status: ${statusConfig.label} (click to change)`}
                    data-testid={`button-status-${goal.id}`}
                  >
                    <StatusIcon className={`h-4 w-4 ${statusConfig.color}`} />
                  </button>
                  <div
                    className="flex-1 min-w-0 cursor-pointer"
                    onClick={() => setExpandedGoalId(isExpanded ? null : goal.id)}
                  >
                    <div className={`text-sm font-medium ${goal.status === "complete" ? "line-through" : ""}`}>
                      {goal.title}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Badge variant="outline" className={`text-xs py-0 ${priorityConfig.color}`}>
                        <Flag className="h-2.5 w-2.5 mr-0.5" />
                        {priorityConfig.label}
                      </Badge>
                      {goal.notes && (
                        <StickyNote className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                  <button
                    className="shrink-0 p-1 text-muted-foreground hover:text-foreground transition-colors duration-200"
                    onClick={() => setExpandedGoalId(isExpanded ? null : goal.id)}
                  >
                    {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                </div>
                {isExpanded && (
                  <CardContent className="px-3 pb-3 pt-0 space-y-2.5 border-t border-border/30">
                    {goal.description && (
                      <p className="text-xs text-muted-foreground mt-2">{goal.description}</p>
                    )}
                    <NotesEditor
                      goalId={goal.id}
                      initialNotes={goal.notes || ""}
                      onSave={debouncedNoteUpdate}
                    />
                    <div className="flex items-center gap-2">
                      <Select
                        value={goal.priority}
                        onValueChange={(v) => updateMutation.mutate({ goalId: goal.id, updates: { priority: v } })}
                      >
                        <SelectTrigger className="h-7 w-24 text-xs rounded-lg" data-testid={`select-priority-${goal.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                        </SelectContent>
                      </Select>
                      <div className="flex-1" />
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => deleteMutation.mutate(goal.id)}
                        disabled={deleteMutation.isPending}
                        data-testid={`button-delete-${goal.id}`}
                      >
                        <Trash2 className="h-3 w-3 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    </ScrollArea>
  );
}
