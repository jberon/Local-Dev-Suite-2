import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Cpu,
  Activity,
  Layers,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import type { ModelSlot, PoolStats, ParallelConfig, ExecutionState } from "./parallel/types";
import { PoolStatsCards } from "./parallel/pool-stats-cards";
import { LoadedModelsCard } from "./parallel/loaded-models-card";
import { ParallelConfigCard } from "./parallel/parallel-config-card";
import { ActiveSlotsCard } from "./parallel/active-slots-card";
import { PipelineExecutionCard } from "./parallel/pipeline-execution-card";

export function ParallelExecutionPanel() {
  const { toast } = useToast();
  const [localConfig, setLocalConfig] = useState<ParallelConfig | null>(null);

  const poolStatsQuery = useQuery<PoolStats>({
    queryKey: ["/api/parallel/pool/stats"],
    refetchInterval: 3000,
  });

  const slotsQuery = useQuery<ModelSlot[]>({
    queryKey: ["/api/parallel/pool/slots"],
    refetchInterval: 3000,
  });

  const configQuery = useQuery<ParallelConfig>({
    queryKey: ["/api/parallel/pipeline/config"],
  });

  const executionStateQuery = useQuery<ExecutionState>({
    queryKey: ["/api/parallel/pipeline/state"],
    refetchInterval: 2000,
  });

  useEffect(() => {
    if (configQuery.data && !localConfig) {
      setLocalConfig(configQuery.data);
    }
  }, [configQuery.data, localConfig]);

  const discoverMutation = useMutation({
    mutationFn: () => fetch("/api/parallel/pool/discover").then(r => r.json()),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/parallel/pool/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/parallel/pool/slots"] });
      const modelCount = Object.values(data.models || {}).reduce(
        (sum: number, arr: unknown) => sum + (Array.isArray(arr) ? arr.length : 0), 0
      );
      toast({
        title: "Models Discovered",
        description: `Found ${modelCount} model(s) across ${Object.keys(data.models || {}).length} endpoint(s).`,
      });
    },
    onError: () => {
      toast({ title: "Discovery Failed", description: "Could not connect to LM Studio.", variant: "destructive" });
    },
  });

  const saveConfigMutation = useMutation({
    mutationFn: (config: Partial<ParallelConfig>) =>
      apiRequest("POST", "/api/parallel/pipeline/configure", config),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/parallel/pipeline/config"] });
      toast({ title: "Configuration Saved", description: "Parallel execution settings updated." });
    },
  });

  const setRoleMutation = useMutation({
    mutationFn: ({ model, role }: { model: string; role: string }) =>
      apiRequest("POST", "/api/parallel/pool/role", { model, role }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/parallel/pool/slots"] });
      queryClient.invalidateQueries({ queryKey: ["/api/parallel/pool/stats"] });
    },
  });

  const startDiscoveryMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/parallel/pool/start-discovery", { intervalMs: 30000 }),
    onSuccess: () => {
      toast({ title: "Auto-Discovery Started", description: "Models will be refreshed every 30 seconds." });
    },
  });

  const handleSaveConfig = useCallback(() => {
    if (localConfig) {
      saveConfigMutation.mutate(localConfig);
    }
  }, [localConfig, saveConfigMutation]);

  const stats = poolStatsQuery.data;
  const slots = slotsQuery.data || [];
  const execState = executionStateQuery.data;

  const uniqueModels = stats?.models || [];
  const busySlots = slots.filter(s => s.busy);
  const hasActiveExecution = execState && execState.activeStreams.length > 0;

  return (
    <div className="space-y-4" data-testid="panel-parallel-execution">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" />
          <span className="font-medium text-sm">Available Models</span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="outline"
            onClick={() => discoverMutation.mutate()}
            disabled={discoverMutation.isPending}
            data-testid="button-discover-models"
          >
            {discoverMutation.isPending ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
            <span className="ml-1">Discover</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => startDiscoveryMutation.mutate()}
            title="Start auto-discovery"
            data-testid="button-auto-discover"
          >
            <Activity className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {stats && <PoolStatsCards stats={stats} />}

      {uniqueModels.length > 0 && (
        <LoadedModelsCard
          models={uniqueModels}
          slots={slots}
          onSetRole={(params) => setRoleMutation.mutate(params)}
        />
      )}

      {uniqueModels.length === 0 && !discoverMutation.isPending && (
        <Card>
          <CardContent className="p-4 text-center text-sm text-muted-foreground">
            <Cpu className="h-8 w-8 mx-auto mb-2 opacity-40" />
            <p>No models discovered yet.</p>
            <p className="text-xs mt-1">Click "Discover" to scan LM Studio for loaded models.</p>
          </CardContent>
        </Card>
      )}

      <Separator />

      {localConfig && (
        <ParallelConfigCard
          config={localConfig}
          onChange={setLocalConfig}
          onSave={handleSaveConfig}
          isSaving={saveConfigMutation.isPending}
        />
      )}

      {busySlots.length > 0 && (
        <>
          <Separator />
          <ActiveSlotsCard busySlots={busySlots} />
        </>
      )}

      {hasActiveExecution && execState && (
        <>
          <Separator />
          <PipelineExecutionCard execState={execState} />
        </>
      )}

      {stats && stats.throughput.tasksPerMinute > 0 && (
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground">Speed</span>
              <span className="font-mono">{stats.throughput.tasksPerMinute} tasks/min</span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
