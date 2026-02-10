import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Server, Clock } from "lucide-react";
import type { ModelSlot, PoolStats } from "./types";
import { truncateModel, formatDuration } from "./types";

interface LoadedModelsCardProps {
  models: PoolStats["models"];
  slots: ModelSlot[];
  onSetRole: (params: { model: string; role: string }) => void;
}

export function LoadedModelsCard({ models, slots, onSetRole }: LoadedModelsCardProps) {
  return (
    <Card>
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Server className="h-4 w-4" />
          Loaded Models
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-0 space-y-2">
        {models.map((model) => (
          <div key={`${model.endpoint}::${model.model}`} className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex-1 min-w-0">
              <div className="text-xs font-mono truncate" title={model.model} data-testid={`text-model-name-${model.model}`}>
                {truncateModel(model.model)}
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{model.busySlots}/{model.totalSlots} busy</span>
                {model.avgLatencyMs > 0 && (
                  <span className="flex items-center gap-0.5">
                    <Clock className="h-3 w-3" />
                    {formatDuration(model.avgLatencyMs)}
                  </span>
                )}
                {model.completedTasks > 0 && (
                  <span>{model.completedTasks} done</span>
                )}
              </div>
            </div>
            <Select
              value={slots.find(s => s.model === model.model)?.role || "any"}
              onValueChange={(role) => onSetRole({ model: model.model, role })}
            >
              <SelectTrigger className="w-24 h-7 text-xs" data-testid={`select-role-${model.model}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any</SelectItem>
                <SelectItem value="planner">Planner</SelectItem>
                <SelectItem value="builder">Builder</SelectItem>
                <SelectItem value="reviewer">Reviewer</SelectItem>
              </SelectContent>
            </Select>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
