import {
  Gauge,
  FileText,
  Layers,
  Clock,
  HardDrive,
  AlertTriangle,
  ListOrdered,
  Cpu,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

interface EstimateData {
  time: {
    estimatedMinutes: number;
    batches: number;
    maxConcurrent: number;
  };
  resources: {
    estimatedMemoryGB: number;
    availableMemoryGB: number;
    modelSlotsNeeded: number;
    modelSlotsAvailable: number;
    willQueue: boolean;
  };
  complexity: {
    level: string;
    average: number;
  };
  queue: {
    currentlyQueued: number;
    currentlyRunning: number;
  };
}

export interface BatchLaunchConfirmStepProps {
  selectedProjectNames: string[];
  batchPrompt: string;
  estimating: boolean;
  estimate: EstimateData | undefined;
}

export function BatchLaunchConfirmStep({
  selectedProjectNames,
  batchPrompt,
  estimating,
  estimate,
}: BatchLaunchConfirmStepProps) {
  return (
    <div className="space-y-3" data-testid="wizard-step-3-content">
      <div>
        <Label className="text-xs font-medium mb-2 block flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5" />
          Selected Projects ({selectedProjectNames.length})
        </Label>
        <div className="flex flex-wrap gap-1" data-testid="summary-project-list">
          {selectedProjectNames.map((name, i) => (
            <Badge key={i} variant="secondary" className="text-[10px]" data-testid={`summary-project-${i}`}>
              {name}
            </Badge>
          ))}
        </div>
      </div>

      <div>
        <Label className="text-xs font-medium mb-1.5 block flex items-center gap-1.5">
          <FileText className="h-3.5 w-3.5" />
          Prompt
        </Label>
        <Card className="p-3 bg-muted/30">
          <p className="text-xs text-foreground whitespace-pre-wrap max-h-[80px] overflow-y-auto" data-testid="summary-prompt-text">
            {batchPrompt}
          </p>
        </Card>
      </div>

      <div>
        <Label className="text-xs font-medium mb-1.5 block flex items-center gap-1.5">
          <Gauge className="h-3.5 w-3.5" />
          Resource Estimation
        </Label>
        {estimating ? (
          <div className="space-y-2" data-testid="estimation-loading">
            <Skeleton className="h-16 w-full rounded-md" />
            <Skeleton className="h-16 w-full rounded-md" />
          </div>
        ) : estimate ? (
          <div className="grid grid-cols-2 gap-2" data-testid="estimation-results">
            <Card className="p-3 bg-muted/30" data-testid="estimation-time">
              <div className="flex items-center gap-1.5 mb-1">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[10px] font-medium text-muted-foreground">Time Estimate</span>
              </div>
              <p className="text-sm font-semibold text-foreground" data-testid="estimation-time-value">
                ~{estimate.time.estimatedMinutes} min
              </p>
              <p className="text-[10px] text-muted-foreground" data-testid="estimation-time-detail">
                {estimate.time.batches} batch{estimate.time.batches !== 1 ? "es" : ""} of {estimate.time.maxConcurrent} concurrent
              </p>
            </Card>

            <Card className="p-3 bg-muted/30" data-testid="estimation-memory">
              <div className="flex items-center gap-1.5 mb-1">
                <HardDrive className={`h-3.5 w-3.5 ${estimate.resources.estimatedMemoryGB > estimate.resources.availableMemoryGB ? "text-red-500" : "text-muted-foreground"}`} />
                <span className="text-[10px] font-medium text-muted-foreground">Memory</span>
              </div>
              <p className={`text-sm font-semibold ${estimate.resources.estimatedMemoryGB > estimate.resources.availableMemoryGB ? "text-red-500 dark:text-red-400" : "text-foreground"}`} data-testid="estimation-memory-value">
                {estimate.resources.estimatedMemoryGB} GB / {estimate.resources.availableMemoryGB} GB
              </p>
              {estimate.resources.estimatedMemoryGB > estimate.resources.availableMemoryGB && (
                <p className="text-[10px] text-red-500 dark:text-red-400 flex items-center gap-1" data-testid="estimation-memory-warning">
                  <AlertTriangle className="h-3 w-3" />
                  May exceed available memory
                </p>
              )}
            </Card>

            <Card className="p-3 bg-muted/30" data-testid="estimation-complexity">
              <div className="flex items-center gap-1.5 mb-1">
                <Cpu className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[10px] font-medium text-muted-foreground">Complexity</span>
              </div>
              <Badge
                variant="secondary"
                className={`text-[10px] ${
                  estimate.complexity.level === "Low"
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 border"
                    : estimate.complexity.level === "Medium"
                      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 border"
                      : "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20 border"
                }`}
                data-testid="estimation-complexity-badge"
              >
                {estimate.complexity.level} ({estimate.complexity.average})
              </Badge>
            </Card>

            <Card className="p-3 bg-muted/30" data-testid="estimation-slots">
              <div className="flex items-center gap-1.5 mb-1">
                <ListOrdered className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[10px] font-medium text-muted-foreground">Model Slots</span>
              </div>
              <p className="text-sm font-semibold text-foreground" data-testid="estimation-slots-value">
                {estimate.resources.modelSlotsNeeded} / {estimate.resources.modelSlotsAvailable} available
              </p>
              {estimate.resources.willQueue && (
                <p className="text-[10px] text-amber-500 dark:text-amber-400" data-testid="estimation-slots-queued">
                  Some agents will be queued
                </p>
              )}
            </Card>

            {(estimate.queue.currentlyQueued > 0 || estimate.queue.currentlyRunning > 0) && (
              <Card className="col-span-2 p-3 bg-amber-500/5 border-amber-500/20 border" data-testid="estimation-queue-impact">
                <div className="flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                  <span className="text-xs text-amber-600 dark:text-amber-400" data-testid="estimation-queue-text">
                    {estimate.queue.currentlyRunning > 0 && `${estimate.queue.currentlyRunning} job${estimate.queue.currentlyRunning !== 1 ? "s" : ""} running`}
                    {estimate.queue.currentlyRunning > 0 && estimate.queue.currentlyQueued > 0 && ", "}
                    {estimate.queue.currentlyQueued > 0 && `${estimate.queue.currentlyQueued} job${estimate.queue.currentlyQueued !== 1 ? "s" : ""} already queued`}
                  </span>
                </div>
              </Card>
            )}
          </div>
        ) : (
          <Card className="p-3 bg-muted/30">
            <div className="flex items-center gap-2 text-xs text-muted-foreground" data-testid="estimation-unavailable">
              <Gauge className="h-3.5 w-3.5" />
              <span>Resource estimation unavailable</span>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
