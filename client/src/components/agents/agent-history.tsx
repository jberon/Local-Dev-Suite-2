import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { AgentJob } from "@shared/agent-types";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { History, RotateCcw, CheckCircle2, XCircle, Square, Layers, Loader2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface AgentHistoryProps {
  projectId: string;
  projectName: string;
  formatTimeAgo: (ts: number) => string;
  formatDuration: (ms: number) => string;
  formatModelName: (model: string | null) => string;
}

export function AgentHistory({ projectId, projectName, formatTimeAgo, formatDuration, formatModelName }: AgentHistoryProps) {
  const [rerunDialogJob, setRerunDialogJob] = useState<AgentJob | null>(null);
  const [rerunPrompt, setRerunPrompt] = useState("");
  const [isRerunning, setIsRerunning] = useState(false);
  const { toast } = useToast();

  // Note: /api/v1/agent-queue/* is the preferred versioned path; /api/agent-queue/* is deprecated
  const { data: history = [], isLoading } = useQuery<AgentJob[]>({
    queryKey: ["/api/agent-queue/history", projectId],
  });

  const handleRerun = async () => {
    if (!rerunDialogJob) return;
    setIsRerunning(true);
    try {
      await apiRequest("POST", `/api/agent-queue/rerun/${rerunDialogJob.id}`, {
        promptOverride: rerunPrompt || undefined,
      });
      toast({ title: "Agent re-launched", description: `Re-running on ${projectName}` });
      setRerunDialogJob(null);
      queryClient.invalidateQueries({ queryKey: ["/api/agent-queue/jobs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/agent-queue/history", projectId] });
    } catch (err) {
      toast({ title: "Re-run failed", description: String(err), variant: "destructive" });
    } finally {
      setIsRerunning(false);
    }
  };

  const openRerunDialog = (job: AgentJob) => {
    setRerunDialogJob(job);
    setRerunPrompt(job.prompt);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8" data-testid="history-loading">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        <span className="ml-2 text-sm text-muted-foreground">Loading history...</span>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="text-center py-8" data-testid="history-empty">
        <History className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">No history for this project yet</p>
      </div>
    );
  }

  return (
    <div data-testid={`history-panel-${projectId}`}>
      <div className="flex items-center gap-2 mb-3">
        <History className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-medium text-foreground" data-testid="text-history-title">
          History for {projectName}
        </h3>
        <Badge variant="secondary" className="text-[10px]" data-testid="badge-history-count">
          {history.length}
        </Badge>
      </div>

      <div className="space-y-2">
        {history.map((job) => (
          <Card key={job.id} className="p-3" data-testid={`card-history-job-${job.id}`}>
            <div className="flex items-start gap-2">
              {job.status === "completed" && <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />}
              {job.status === "failed" && <XCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />}
              {job.status === "cancelled" && <Square className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />}

              <div className="flex-1 min-w-0">
                <p className="text-xs text-foreground line-clamp-2 mb-1" data-testid={`text-history-prompt-${job.id}`}>
                  {job.prompt}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge
                    variant="secondary"
                    className={`text-[10px] ${
                      job.status === "completed" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 border" :
                      job.status === "failed" ? "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20 border" :
                      ""
                    }`}
                    data-testid={`badge-history-status-${job.id}`}
                  >
                    {job.status}
                  </Badge>
                  {job.model && (
                    <Badge variant="secondary" className="text-[10px]" data-testid={`badge-history-model-${job.id}`}>
                      <Layers className="h-2.5 w-2.5 mr-0.5" />
                      {formatModelName(job.model)}
                    </Badge>
                  )}
                  {job.completedAt && job.startedAt && (
                    <span className="text-[10px] text-muted-foreground" data-testid={`text-history-duration-${job.id}`}>
                      {formatDuration(job.completedAt - job.startedAt)}
                    </span>
                  )}
                  <span className="text-[10px] text-muted-foreground" data-testid={`text-history-time-${job.id}`}>
                    {formatTimeAgo(job.completedAt || job.queuedAt)}
                  </span>
                  {job.tokensUsed > 0 && (
                    <span className="text-[10px] text-muted-foreground">
                      {job.tokensUsed.toLocaleString()} credits
                    </span>
                  )}
                </div>
                {job.error && (
                  <p className="text-[10px] text-red-400 mt-1 truncate" data-testid={`text-history-error-${job.id}`}>
                    {job.error}
                  </p>
                )}
              </div>

              <Button
                variant="ghost"
                size="icon"
                className="shrink-0"
                onClick={() => openRerunDialog(job)}
                data-testid={`button-rerun-${job.id}`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Dialog open={!!rerunDialogJob} onOpenChange={(open) => { if (!open) setRerunDialogJob(null); }}>
        <DialogContent data-testid="dialog-rerun">
          <DialogHeader>
            <DialogTitle data-testid="text-rerun-dialog-title">Re-run Agent</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <p className="text-xs text-muted-foreground mb-1">Project</p>
              <p className="text-sm font-medium" data-testid="text-rerun-project">{projectName}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Edit prompt before re-launching</p>
              <Textarea
                value={rerunPrompt}
                onChange={(e) => setRerunPrompt(e.target.value)}
                className="min-h-[120px] text-sm"
                data-testid="textarea-rerun-prompt"
              />
            </div>
            {rerunDialogJob?.model && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Original model</p>
                <Badge variant="secondary" className="text-[10px]" data-testid="badge-rerun-model">
                  <Layers className="h-2.5 w-2.5 mr-0.5" />
                  {formatModelName(rerunDialogJob.model)}
                </Badge>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRerunDialogJob(null)}
              data-testid="button-rerun-cancel"
            >
              Cancel
            </Button>
            <Button
              onClick={handleRerun}
              disabled={isRerunning || !rerunPrompt.trim()}
              data-testid="button-rerun-confirm"
            >
              {isRerunning ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Re-running...
                </>
              ) : (
                <>
                  <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                  Re-run Agent
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
