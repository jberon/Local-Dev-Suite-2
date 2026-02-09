import { useState } from "react";
import { Activity, Bot, Plus, Zap, History, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ResourceBar } from "./resource-bar";
import { StatsRow } from "./stats-row";
import { ModelPoolPanel } from "./model-pool-panel";
import { AgentCard } from "./agent-card";
import { AgentHistory } from "./agent-history";
import type { AgentJob, ResourceInfo, QueueStats, PoolStats } from "@shared/agent-types";

export interface AgentsTabProps {
  activeJobs: AgentJob[];
  completedJobs: AgentJob[];
  allJobs: AgentJob[];
  resources: ResourceInfo | undefined;
  queueStats: QueueStats | undefined;
  poolStats: PoolStats | undefined;
  expandedJob: string | null;
  dragOverJobId: string | null;
  onExpandToggle: (jobId: string | null) => void;
  onSelectProject: (id: string) => void;
  onCreateProject: () => void;
  onPause: (jobId: string) => void;
  onResume: (jobId: string) => void;
  onRetry: (jobId: string) => void;
  onCancel: (jobId: string) => void;
  onClearCompleted: () => void;
  onDragStart: (jobId: string) => void;
  onDragOver: (e: React.DragEvent, jobId: string) => void;
  onDragLeave: () => void;
  onDrop: (jobId: string) => void;
  onDragEnd: () => void;
  onReorder: (jobId: string, newIndex: number) => void;
  formatDuration: (ms: number) => string;
  formatModelName: (model: string | null) => string;
}

const formatTimeAgo = (timestamp: number) => {
  const diff = Date.now() - timestamp;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

export function AgentsTab({
  activeJobs,
  completedJobs,
  allJobs,
  resources,
  queueStats,
  poolStats,
  expandedJob,
  dragOverJobId,
  onExpandToggle,
  onSelectProject,
  onCreateProject,
  onPause,
  onResume,
  onRetry,
  onCancel,
  onClearCompleted,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onReorder,
  formatDuration,
  formatModelName,
}: AgentsTabProps) {
  const [historyProject, setHistoryProject] = useState<{ id: string; name: string } | null>(null);

  const uniqueProjects = Array.from(
    new Map(completedJobs.map(j => [j.projectId, { id: j.projectId, name: j.projectName }])).values()
  );

  if (historyProject) {
    return (
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setHistoryProject(null)}
            data-testid="button-back-from-history"
          >
            <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
            Back
          </Button>
        </div>
        <AgentHistory
          projectId={historyProject.id}
          projectName={historyProject.name}
          formatTimeAgo={formatTimeAgo}
          formatDuration={formatDuration}
          formatModelName={formatModelName}
        />
      </div>
    );
  }

  return (
    <div>
      {resources && <ResourceBar resources={resources} />}
      {queueStats && <StatsRow queueStats={queueStats} jobs={allJobs} formatDuration={formatDuration} />}
      {poolStats && poolStats.models.length > 0 && <ModelPoolPanel poolStats={poolStats} formatModelName={formatModelName} />}

      {activeJobs.length > 0 && (
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-2">
            <Activity className="h-4 w-4 text-blue-500 animate-pulse" />
            <h3 className="text-sm font-medium text-foreground">Active Agents ({activeJobs.length})</h3>
          </div>
          <div className="space-y-2">
            {activeJobs.map((job, idx) => (
              <AgentCard
                key={job.id}
                job={job}
                index={idx}
                expandedJob={expandedJob}
                dragOverJobId={dragOverJobId}
                onExpandToggle={onExpandToggle}
                onSelectProject={onSelectProject}
                onPause={onPause}
                onResume={onResume}
                onRetry={onRetry}
                onCancel={onCancel}
                onDragStart={onDragStart}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                onDragEnd={onDragEnd}
                onReorder={onReorder}
                formatDuration={formatDuration}
                formatModelName={formatModelName}
              />
            ))}
          </div>
        </div>
      )}

      {activeJobs.length === 0 && (
        <Card className="mb-4 p-8 text-center" data-testid="card-no-active-agents">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Bot className="h-10 w-10 text-muted-foreground/30" />
            <Zap className="h-6 w-6 text-muted-foreground/20" />
          </div>
          <p className="text-sm font-medium text-foreground mb-1" data-testid="text-empty-agents-title">No active agents</p>
          <p className="text-xs text-muted-foreground/70 mb-4 max-w-sm mx-auto" data-testid="text-empty-agents-description">
            Agents autonomously build, test, and refine your projects. Launch one to start generating code across your projects in parallel.
          </p>
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <Button size="sm" onClick={onCreateProject} data-testid="button-new-project-agents">
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              New Project
            </Button>
            <Button size="sm" variant="outline" onClick={onCreateProject} data-testid="button-launch-first-agent">
              <Zap className="h-3.5 w-3.5 mr-1.5" />
              Launch your first agent
            </Button>
          </div>
        </Card>
      )}

      {completedJobs.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-muted-foreground">Recent ({completedJobs.length})</h3>
            <div className="flex items-center gap-2 flex-wrap">
              {uniqueProjects.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap">
                  {uniqueProjects.slice(0, 5).map((proj) => (
                    <Button
                      key={proj.id}
                      variant="ghost"
                      size="sm"
                      className="text-xs gap-1"
                      onClick={() => setHistoryProject(proj)}
                      data-testid={`button-history-${proj.id}`}
                    >
                      <History className="h-3 w-3" />
                      {proj.name.length > 15 ? proj.name.slice(0, 12) + "..." : proj.name}
                    </Button>
                  ))}
                </div>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="text-xs h-7"
                onClick={onClearCompleted}
                data-testid="button-clear-completed"
              >
                Clear
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            {completedJobs.slice(0, 10).map((job, idx) => (
              <AgentCard
                key={job.id}
                job={job}
                index={idx}
                expandedJob={expandedJob}
                dragOverJobId={dragOverJobId}
                onExpandToggle={onExpandToggle}
                onSelectProject={onSelectProject}
                onPause={onPause}
                onResume={onResume}
                onRetry={onRetry}
                onCancel={onCancel}
                onDragStart={onDragStart}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                onDragEnd={onDragEnd}
                onReorder={onReorder}
                formatDuration={formatDuration}
                formatModelName={formatModelName}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
