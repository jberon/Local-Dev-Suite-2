import {
  Cpu,
  MemoryStick,
  Server,
  Bot,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ResourceInfo } from "@shared/agent-types";

export interface ResourceBarProps {
  resources: ResourceInfo;
}

function getUsageColor(percentage: number): string {
  if (percentage >= 80) return "bg-red-500";
  if (percentage >= 60) return "bg-yellow-500";
  return "bg-primary";
}

function getUsageLabel(percentage: number): string {
  if (percentage >= 80) return "Critical";
  if (percentage >= 60) return "Warning";
  return "Normal";
}

function getUsageBadgeClass(percentage: number): string {
  if (percentage >= 80) return "bg-red-500/10 text-red-500";
  if (percentage >= 60) return "bg-yellow-500/10 text-yellow-500";
  return "bg-emerald-500/10 text-emerald-500";
}

export function ResourceBar({ resources }: ResourceBarProps) {
  const memUsedPercent = Math.round(((resources.totalMemoryGB - resources.freeMemoryGB) / resources.totalMemoryGB) * 100);
  const agentCapacity = resources.maxConcurrentAgents > 0
    ? Math.round((resources.currentConcurrentAgents / resources.maxConcurrentAgents) * 100)
    : 0;
  const modelSlotsPercent = resources.modelSlots.total > 0
    ? Math.round((resources.modelSlots.busy / resources.modelSlots.total) * 100)
    : 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4" data-testid="resource-bar">
      <Tooltip>
        <TooltipTrigger asChild>
          <Card className="p-3" data-testid="card-resource-agents">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <Bot className="h-4 w-4 text-primary" />
              <span className="text-xs font-medium text-foreground">Agents</span>
              <Badge variant="secondary" className={`text-[10px] ml-auto ${getUsageBadgeClass(agentCapacity)}`} data-testid="badge-agents-status">
                {getUsageLabel(agentCapacity)}
              </Badge>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-foreground" data-testid="text-active-agents">
                {resources.currentConcurrentAgents}
              </span>
              <span className="text-xs text-muted-foreground">/ {resources.maxConcurrentAgents} max</span>
            </div>
            <div className="mt-1.5 h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${getUsageColor(agentCapacity)}`}
                style={{ width: `${agentCapacity}%` }}
              />
            </div>
            {resources.queuedAgents > 0 && (
              <span className="text-[10px] text-amber-500 mt-1 block">+{resources.queuedAgents} queued</span>
            )}
          </Card>
        </TooltipTrigger>
        <TooltipContent data-testid="tooltip-resource-agents">
          Number of agents that can run simultaneously based on your hardware
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <Card className="p-3" data-testid="card-resource-memory">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <MemoryStick className="h-4 w-4 text-blue-500" />
              <span className="text-xs font-medium text-foreground">Memory</span>
              <Badge variant="secondary" className={`text-[10px] ml-auto ${getUsageBadgeClass(memUsedPercent)}`} data-testid="badge-memory-status">
                {getUsageLabel(memUsedPercent)}
              </Badge>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-foreground" data-testid="text-memory-used">
                {(resources.totalMemoryGB - resources.freeMemoryGB).toFixed(1)}
              </span>
              <span className="text-xs text-muted-foreground">/ {resources.totalMemoryGB.toFixed(0)} GB</span>
            </div>
            <div className="mt-1.5 h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${getUsageColor(memUsedPercent)}`}
                style={{ width: `${memUsedPercent}%` }}
              />
            </div>
          </Card>
        </TooltipTrigger>
        <TooltipContent data-testid="tooltip-resource-memory">
          Available system memory for running models and agents
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <Card className="p-3" data-testid="card-resource-cpu">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <Cpu className="h-4 w-4 text-emerald-500" />
              <span className="text-xs font-medium text-foreground">CPU</span>
              <Badge variant="secondary" className={`text-[10px] ml-auto ${getUsageBadgeClass(resources.cpuUsagePercent)}`} data-testid="badge-cpu-status">
                {getUsageLabel(resources.cpuUsagePercent)}
              </Badge>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-foreground" data-testid="text-cpu-usage">
                {resources.cpuUsagePercent}%
              </span>
              <span className="text-xs text-muted-foreground">{resources.cpuCores} cores</span>
            </div>
            <div className="mt-1.5 h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${getUsageColor(resources.cpuUsagePercent)}`}
                style={{ width: `${resources.cpuUsagePercent}%` }}
              />
            </div>
          </Card>
        </TooltipTrigger>
        <TooltipContent data-testid="tooltip-resource-cpu">
          How much of the processor is being used by agent tasks
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <Card className="p-3" data-testid="card-resource-model-slots">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <Server className="h-4 w-4 text-amber-500" />
              <span className="text-xs font-medium text-foreground">Model Slots</span>
              <Badge variant="secondary" className={`text-[10px] ml-auto ${getUsageBadgeClass(modelSlotsPercent)}`} data-testid="badge-model-slots-status">
                {getUsageLabel(modelSlotsPercent)}
              </Badge>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-foreground" data-testid="text-model-slots">
                {resources.modelSlots.available}
              </span>
              <span className="text-xs text-muted-foreground">/ {resources.modelSlots.total} available</span>
            </div>
            <div className="mt-1.5 h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${getUsageColor(modelSlotsPercent)}`}
                style={{ width: `${modelSlotsPercent}%` }}
              />
            </div>
          </Card>
        </TooltipTrigger>
        <TooltipContent data-testid="tooltip-resource-model-slots">
          Number of AI model instances available for processing
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
