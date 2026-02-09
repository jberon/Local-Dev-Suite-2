import { useRef, useEffect } from "react";
import {
  Clock,
  Loader2,
  CheckCircle2,
  Play,
  Square,
  Layers,
  XCircle,
  ChevronDown,
  ChevronUp,
  Pause,
  RotateCcw,
  Radio,
  GripVertical,
  Brain,
  Timer,
  Cpu,
  FileText,
  Activity,
  Code,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import type { AgentJob } from "@shared/agent-types";

const formatRelativeTime = (timestamp: number | null) => {
  if (!timestamp) return "\u2014";
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return `${Math.floor(seconds / 3600)}h ago`;
};

export interface AgentCardProps {
  job: AgentJob;
  index?: number;
  expandedJob: string | null;
  dragOverJobId: string | null;
  onExpandToggle: (jobId: string | null) => void;
  onSelectProject: (id: string) => void;
  onPause: (jobId: string) => void;
  onResume: (jobId: string) => void;
  onRetry: (jobId: string) => void;
  onCancel: (jobId: string) => void;
  onDragStart: (jobId: string) => void;
  onDragOver: (e: React.DragEvent, jobId: string) => void;
  onDragLeave: () => void;
  onDrop: (jobId: string) => void;
  onDragEnd: () => void;
  onReorder?: (jobId: string, newIndex: number) => void;
  formatDuration: (ms: number) => string;
  formatModelName: (model: string | null) => string;
}

export function AgentCard({
  job,
  index,
  expandedJob,
  dragOverJobId,
  onExpandToggle,
  onSelectProject,
  onPause,
  onResume,
  onRetry,
  onCancel,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onReorder,
  formatDuration,
  formatModelName,
}: AgentCardProps) {
  const isExpanded = expandedJob === job.id;
  const elapsed = job.startedAt ? Date.now() - job.startedAt : 0;
  const isActive = job.status === "running" || job.status === "queued" || job.status === "paused";
  const isDraggable = job.status === "queued";
  const isDragTarget = dragOverJobId === job.id;

  const codePreviewRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (job.status === "running" && codePreviewRef.current) {
      codePreviewRef.current.scrollTop = codePreviewRef.current.scrollHeight;
    }
  }, [job.streamChunks?.length, job.status]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isDraggable || index === undefined || !onReorder) return;
    if (e.altKey && e.key === "ArrowUp" && index > 0) {
      e.preventDefault();
      onReorder(job.id, index - 1);
    } else if (e.altKey && e.key === "ArrowDown") {
      e.preventDefault();
      onReorder(job.id, index + 1);
    }
  };

  return (
    <div className={`border-t-2 ${isDragTarget ? "border-primary" : "border-transparent"} transition-colors`}>
      <Card
        key={job.id}
        className={`overflow-visible transition-all ${
          job.status === "running" ? "ring-1 ring-blue-500/30" :
          job.status === "paused" ? "ring-1 ring-amber-500/30" :
          job.status === "queued" ? "ring-1 ring-amber-500/20" : ""
        }`}
        data-testid={`card-agent-job-${job.id}`}
        draggable={isDraggable}
        tabIndex={isDraggable ? 0 : undefined}
        role={isDraggable ? "listitem" : undefined}
        aria-label={isDraggable ? `Queued job: ${job.projectName}. Use Alt+Arrow keys to reorder.` : undefined}
        onKeyDown={handleKeyDown}
        onDragStart={() => isDraggable && onDragStart(job.id)}
        onDragOver={(e) => isDraggable && onDragOver(e, job.id)}
        onDragLeave={onDragLeave}
        onDrop={() => isDraggable && onDrop(job.id)}
        onDragEnd={onDragEnd}
      >
        <div className="p-3">
          <div className="flex items-center gap-2 mb-2">
            {isDraggable && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="shrink-0 cursor-grab" data-testid={`drag-handle-${job.id}`}>
                    <GripVertical className="h-4 w-4 text-muted-foreground/60" />
                  </span>
                </TooltipTrigger>
                <TooltipContent side="left" className="text-xs">
                  Drag to reorder or use Alt+Arrow keys
                </TooltipContent>
              </Tooltip>
            )}
          {job.status === "running" && (
            <div className="relative">
              <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
              <div className="absolute inset-0 bg-blue-500/20 rounded-full animate-ping" />
            </div>
          )}
          {job.status === "queued" && <Clock className="h-5 w-5 text-amber-500" />}
          {job.status === "completed" && <CheckCircle2 className="h-5 w-5 text-emerald-500" />}
          {job.status === "failed" && <XCircle className="h-5 w-5 text-red-500" />}
          {job.status === "paused" && <Pause className="h-5 w-5 text-amber-500" />}
          {job.status === "cancelled" && <Square className="h-5 w-5 text-muted-foreground" />}

          <button
            className="text-sm font-medium text-foreground hover:underline text-left flex-1 line-clamp-2"
            onClick={() => onSelectProject(job.projectId)}
            title={job.projectName}
            data-testid={`link-agent-project-${job.projectId}`}
          >
            {job.projectName}
          </button>

          {job.model && (
            <Badge variant="secondary" className="text-[10px] shrink-0" data-testid={`badge-model-${job.id}`}>
              <Layers className="h-2.5 w-2.5 mr-0.5" />
              {formatModelName(job.model)}
            </Badge>
          )}

          {job.status === "running" && (
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 text-amber-500"
              onClick={(e) => { e.stopPropagation(); onPause(job.id); }}
              data-testid={`button-pause-agent-${job.id}`}
            >
              <Pause className="h-3.5 w-3.5" />
            </Button>
          )}
          {job.status === "paused" && (
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 text-emerald-500"
              onClick={(e) => { e.stopPropagation(); onResume(job.id); }}
              data-testid={`button-resume-agent-${job.id}`}
            >
              <Play className="h-3.5 w-3.5" />
            </Button>
          )}
          {job.status === "failed" && job.retryCount !== undefined && job.maxRetries !== undefined && job.retryCount < job.maxRetries && (
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 text-blue-500"
              onClick={(e) => { e.stopPropagation(); onRetry(job.id); }}
              data-testid={`button-retry-agent-${job.id}`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          )}

          {isActive && (
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 text-red-500"
              onClick={(e) => { e.stopPropagation(); onCancel(job.id); }}
              data-testid={`button-stop-agent-${job.id}`}
            >
              <Square className="h-3.5 w-3.5" />
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            className="shrink-0"
            onClick={() => onExpandToggle(isExpanded ? null : job.id)}
            data-testid={`button-expand-agent-${job.id}`}
          >
            {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </Button>
        </div>

        {job.status === "running" && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-blue-500 font-medium">{job.phase}</span>
              <span className="text-muted-foreground">{job.progress}%</span>
            </div>
            <Progress value={job.progress} className="h-1.5" />
            <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
              <span>{formatDuration(elapsed)} elapsed</span>
              {job.estimatedTimeMs && (
                <span>~{formatDuration(Math.max(0, job.estimatedTimeMs - elapsed))} remaining</span>
              )}
              {job.tokensUsed > 0 && <span>{job.tokensUsed.toLocaleString()} credits</span>}
            </div>
          </div>
        )}

        {job.status === "queued" && (
          <div className="flex items-center gap-2 text-xs text-amber-500">
            <Radio className="h-3 w-3" />
            <span>Waiting for model slot... (priority: {job.priority.toFixed(1)})</span>
          </div>
        )}

        {job.status === "paused" && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-amber-500 font-medium">Paused</span>
              <span className="text-muted-foreground">{job.progress}%</span>
            </div>
            <Progress value={job.progress} className="h-1.5" />
          </div>
        )}

        {job.status === "completed" && (
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="text-emerald-500">Completed</span>
            {job.completedAt && job.startedAt && (
              <span>{formatDuration(job.completedAt - job.startedAt)}</span>
            )}
            {job.tokensUsed > 0 && <span>{job.tokensUsed.toLocaleString()} credits</span>}
          </div>
        )}

        {job.status === "failed" && (
          <div className="text-xs text-red-400 truncate">
            {job.error || "Unknown error"}
          </div>
        )}

        {isExpanded && (
          <div className="mt-3 border-t border-border/40 bg-muted/30 rounded-b-md -mx-3 -mb-3 px-3 pb-3 pt-3 space-y-3" data-testid={`expanded-details-${job.id}`}>
            <div className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Prompt:</span> {job.prompt.slice(0, 300)}
              {job.prompt.length > 300 && "..."}
            </div>

            <div className="space-y-1.5" data-testid={`section-status-${job.id}`}>
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                <Activity className="h-3 w-3" />
                Status
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge
                  variant="secondary"
                  className={`text-[10px] ${
                    job.status === "running" ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 border" :
                    job.status === "completed" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 border" :
                    job.status === "failed" ? "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20 border" :
                    job.status === "paused" ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 border" :
                    job.status === "queued" ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 border" :
                    ""
                  }`}
                  data-testid={`badge-status-${job.id}`}
                >
                  {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
                </Badge>
                {job.phase && job.status === "running" && (
                  <span className="text-[11px] text-blue-500 font-medium">{job.phase}</span>
                )}
              </div>
              {(job.status === "running" || job.status === "paused") && (
                <div className="flex items-center gap-2 mt-1">
                  <Progress value={job.progress} className="h-1.5 flex-1" />
                  <span className="text-[11px] font-medium text-muted-foreground w-8 text-right">{job.progress}%</span>
                </div>
              )}
              {job.error && (
                <p className="text-[11px] text-red-400 mt-1">{job.error}</p>
              )}
            </div>

            <div className="space-y-1.5" data-testid={`section-timing-${job.id}`}>
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                <Timer className="h-3 w-3" />
                Timing
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-muted-foreground">Queued</span>
                  <span className="text-foreground">{formatRelativeTime(job.queuedAt)}</span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-muted-foreground">Started</span>
                  <span className="text-foreground">{formatRelativeTime(job.startedAt)}</span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-muted-foreground">Completed</span>
                  <span className="text-foreground">{formatRelativeTime(job.completedAt)}</span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-muted-foreground">Duration</span>
                  <span className="text-foreground">
                    {job.startedAt
                      ? formatDuration((job.completedAt || Date.now()) - job.startedAt)
                      : "\u2014"}
                  </span>
                </div>
              </div>
              {job.estimatedTimeMs && job.status === "running" && (
                <div className="text-[11px] text-muted-foreground">
                  ~{formatDuration(Math.max(0, job.estimatedTimeMs - elapsed))} remaining
                </div>
              )}
            </div>

            <div className="space-y-1.5" data-testid={`section-model-${job.id}`}>
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                <Cpu className="h-3 w-3" />
                Model
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-muted-foreground">Model</span>
                  <span className="text-foreground truncate max-w-[140px]">{formatModelName(job.model)}</span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-muted-foreground">Slot</span>
                  <span className="text-foreground">{job.slotId ? job.slotId.split("::").pop() : "\u2014"}</span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-muted-foreground">Credits</span>
                  <span className="text-foreground">{job.tokensUsed > 0 ? job.tokensUsed.toLocaleString() : "\u2014"}</span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5" data-testid={`section-intelligence-${job.id}`}>
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                <Brain className="h-3 w-3" />
                Intelligence
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                {job.complexityScore !== undefined && (
                  <div className="flex items-center justify-between gap-1 col-span-2">
                    <span className="text-muted-foreground">Difficulty</span>
                    <div className="flex items-center gap-1.5">
                      <div className="flex gap-0.5">
                        {Array.from({ length: 10 }).map((_, i) => (
                          <div
                            key={i}
                            className={`w-1.5 h-3 rounded-sm ${
                              i < job.complexityScore
                                ? job.complexityScore <= 3
                                  ? "bg-emerald-500"
                                  : job.complexityScore <= 6
                                    ? "bg-amber-500"
                                    : "bg-red-500"
                                : "bg-muted-foreground/20"
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-foreground font-medium">{job.complexityScore}/10</span>
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between gap-1">
                  <span className="text-muted-foreground">Preferred</span>
                  <span className="text-foreground truncate max-w-[140px]">{formatModelName(job.preferredModel)}</span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-muted-foreground">Retries</span>
                  <span className="text-foreground">{job.retryCount ?? 0}/{job.maxRetries ?? 3}</span>
                </div>
              </div>
            </div>

            {job.generatedFiles && job.generatedFiles.length > 0 && (
              <div className="space-y-1.5" data-testid={`section-files-${job.id}`}>
                <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                  <FileText className="h-3 w-3" />
                  Generated Files
                </div>
                <div className="flex flex-wrap gap-1">
                  {job.generatedFiles.map((file, i) => (
                    <Badge key={i} variant="secondary" className="text-[10px] font-mono" data-testid={`badge-file-${job.id}-${i}`}>
                      {file.path.split("/").pop()}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {job.status === "running" && job.streamChunks && job.streamChunks.length > 0 && (
              <div className="space-y-1" data-testid={`section-live-code-${job.id}`}>
                <div className="flex items-center gap-1 text-xs text-muted-foreground uppercase font-medium">
                  <Code className="h-3 w-3" />
                  <span>Live Output</span>
                  <span className="ml-auto animate-pulse text-green-500">streaming...</span>
                </div>
                <div
                  ref={codePreviewRef}
                  className="bg-background rounded border border-border/40 max-h-[200px] overflow-auto"
                >
                  <pre className="p-2 text-xs font-mono whitespace-pre-wrap break-words">
                    <code>{job.streamChunks.join("")}</code>
                  </pre>
                </div>
              </div>
            )}

            {(job.status === "completed" || job.status === "failed") && job.outputSummary && (
              <div className="space-y-1" data-testid={`section-output-${job.id}`}>
                <div className="flex items-center gap-1 text-xs text-muted-foreground uppercase font-medium">
                  <FileText className="h-3 w-3" />
                  <span>Output Summary</span>
                </div>
                <div className="bg-background rounded border border-border/40 max-h-[150px] overflow-auto">
                  <pre className="p-2 text-xs font-mono whitespace-pre-wrap break-words">
                    <code>{job.outputSummary}</code>
                  </pre>
                </div>
              </div>
            )}

            <div className="text-[10px] text-muted-foreground/60 pt-1">
              Job ID: {job.id}
            </div>
          </div>
        )}
      </div>
      </Card>
    </div>
  );
}
