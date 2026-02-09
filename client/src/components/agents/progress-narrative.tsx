import { Bot, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import type { AgentJob } from "@shared/agent-types";

interface ProgressNarrativeProps {
  job: AgentJob;
}

const PHASE_NARRATIVES: Record<string, string> = {
  "Waiting": "Waiting for an available slot...",
  "Starting": "Initializing the build environment...",
  "Planning": "Analyzing your requirements and creating a plan...",
  "Generating": "Writing code based on the plan...",
  "Building": "Assembling components and connecting pieces...",
  "Testing": "Running quality checks on generated code...",
  "Finalizing": "Polishing the output and organizing files...",
  "Completed": "All done! Your code is ready.",
  "Failed": "Something went wrong during generation.",
};

export function ProgressNarrative({ job }: ProgressNarrativeProps) {
  const narrative = PHASE_NARRATIVES[job.phase] || `Working on: ${job.phase}`;
  const isActive = job.status === "running";
  const isDone = job.status === "completed";
  const isFailed = job.status === "failed";

  return (
    <div className="flex items-center gap-2 text-sm" data-testid={`progress-narrative-${job.id}`}>
      {isActive && <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />}
      {isDone && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
      {isFailed && <AlertCircle className="h-3.5 w-3.5 text-red-500" />}
      {!isActive && !isDone && !isFailed && <Bot className="h-3.5 w-3.5 text-muted-foreground" />}
      <span className={`${isActive ? "text-foreground" : "text-muted-foreground"}`}>
        {narrative}
      </span>
      {isActive && job.progress > 0 && (
        <span className="text-xs text-muted-foreground ml-auto">{job.progress}%</span>
      )}
    </div>
  );
}
