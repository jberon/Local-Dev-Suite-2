import {
  Cpu,
  MemoryStick,
  Server,
  Bot,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ResourceInfo } from "@shared/agent-types";

export interface ResourceBarProps {
  resources: ResourceInfo;
}

export function ResourceBar({ resources }: ResourceBarProps) {
  const memUsedPercent = Math.round(((resources.totalMemoryGB - resources.freeMemoryGB) / resources.totalMemoryGB) * 100);
  const agentCapacity = resources.maxConcurrentAgents > 0
    ? Math.round((resources.currentConcurrentAgents / resources.maxConcurrentAgents) * 100)
    : 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4" data-testid="resource-bar">
      <Tooltip>
        <TooltipTrigger asChild>
          <Card className="p-3" data-testid="card-resource-agents">
            <div className="flex items-center gap-2 mb-1.5">
              <Bot className="h-4 w-4 text-primary" />
              <span className="text-xs font-medium text-foreground">Agents</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-foreground" data-testid="text-active-agents">
                {resources.currentConcurrentAgents}
              </span>
              <span className="text-xs text-muted-foreground">/ {resources.maxConcurrentAgents} max</span>
            </div>
            <Progress value={agentCapacity} className="mt-1.5 h-1.5" />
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
            <div className="flex items-center gap-2 mb-1.5">
              <MemoryStick className="h-4 w-4 text-blue-500" />
              <span className="text-xs font-medium text-foreground">Memory</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-foreground" data-testid="text-memory-used">
                {(resources.totalMemoryGB - resources.freeMemoryGB).toFixed(1)}
              </span>
              <span className="text-xs text-muted-foreground">/ {resources.totalMemoryGB.toFixed(0)} GB</span>
            </div>
            <Progress value={memUsedPercent} className="mt-1.5 h-1.5" />
          </Card>
        </TooltipTrigger>
        <TooltipContent data-testid="tooltip-resource-memory">
          Available system memory for running models and agents
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <Card className="p-3" data-testid="card-resource-cpu">
            <div className="flex items-center gap-2 mb-1.5">
              <Cpu className="h-4 w-4 text-emerald-500" />
              <span className="text-xs font-medium text-foreground">CPU</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-foreground" data-testid="text-cpu-usage">
                {resources.cpuUsagePercent}%
              </span>
              <span className="text-xs text-muted-foreground">{resources.cpuCores} cores</span>
            </div>
            <Progress value={resources.cpuUsagePercent} className="mt-1.5 h-1.5" />
          </Card>
        </TooltipTrigger>
        <TooltipContent data-testid="tooltip-resource-cpu">
          How much of the processor is being used by agent tasks
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <Card className="p-3" data-testid="card-resource-model-slots">
            <div className="flex items-center gap-2 mb-1.5">
              <Server className="h-4 w-4 text-amber-500" />
              <span className="text-xs font-medium text-foreground">Model Slots</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-foreground" data-testid="text-model-slots">
                {resources.modelSlots.available}
              </span>
              <span className="text-xs text-muted-foreground">/ {resources.modelSlots.total} available</span>
            </div>
            <Progress
              value={resources.modelSlots.total > 0 ? Math.round((resources.modelSlots.busy / resources.modelSlots.total) * 100) : 0}
              className="mt-1.5 h-1.5"
            />
          </Card>
        </TooltipTrigger>
        <TooltipContent data-testid="tooltip-resource-model-slots">
          Number of AI model instances available for processing
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
