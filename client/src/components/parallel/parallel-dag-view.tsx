import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  GitBranch,
  Loader2,
  CheckCircle2,
  XCircle,
  Circle,
  Zap,
  Clock,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  formatDuration,
  type DAGTaskNode,
  type DAGEdge as DAGEdgeData,
  type DAGGroup as DAGGroupData,
  type DAGMetrics,
  type ParallelDAGState,
} from "./types";

interface ParallelDAGViewProps {
  dagState: ParallelDAGState;
  className?: string;
}

const TYPE_COLORS: Record<string, string> = {
  architecture: "bg-purple-500/10 text-purple-600 border-purple-300",
  ui_component: "bg-blue-500/10 text-blue-600 border-blue-300",
  api_endpoint: "bg-green-500/10 text-green-600 border-green-300",
  database: "bg-amber-500/10 text-amber-600 border-amber-300",
  integration: "bg-cyan-500/10 text-cyan-600 border-cyan-300",
  testing: "bg-red-500/10 text-red-600 border-red-300",
  refactoring: "bg-slate-500/10 text-slate-600 border-slate-300",
  documentation: "bg-pink-500/10 text-pink-600 border-pink-300",
  deployment: "bg-indigo-500/10 text-indigo-600 border-indigo-300",
};

function StatusIcon({ status }: { status: DAGTaskNode["status"] }) {
  switch (status) {
    case "completed":
      return <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />;
    case "in_progress":
      return <Loader2 className="w-4 h-4 text-blue-500 animate-spin shrink-0" />;
    case "failed":
      return <XCircle className="w-4 h-4 text-red-500 shrink-0" />;
    case "skipped":
      return <AlertTriangle className="w-4 h-4 text-yellow-500 shrink-0" />;
    case "blocked":
      return <Clock className="w-4 h-4 text-orange-400 shrink-0" />;
    case "pending":
    default:
      return <Circle className="w-4 h-4 text-muted-foreground shrink-0" />;
  }
}

function DAGNodeCard({ node }: { node: DAGTaskNode }) {
  const typeStyle = TYPE_COLORS[node.type] || TYPE_COLORS.integration;

  return (
    <div
      className={cn(
        "flex items-center gap-2 p-2 rounded-lg border transition-all text-sm",
        node.status === "in_progress" && "border-blue-400 bg-blue-500/5 shadow-sm",
        node.status === "completed" && "border-green-300 bg-green-500/5 opacity-80",
        node.status === "failed" && "border-red-300 bg-red-500/5",
        node.status === "pending" && "border-border bg-card",
        node.status === "blocked" && "border-orange-300 bg-orange-500/5 opacity-70",
        node.status === "skipped" && "border-yellow-300 bg-yellow-500/5 opacity-60"
      )}
      data-testid={`dag-node-${node.id}`}
    >
      <StatusIcon status={node.status} />
      <div className="flex-1 min-w-0">
        <div className="font-medium truncate text-xs">{node.title}</div>
        {node.error && (
          <div className="text-[10px] text-red-500 truncate mt-0.5">{node.error}</div>
        )}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0", typeStyle)}>
          {node.type.replace("_", " ")}
        </Badge>
        {node.runningMs !== undefined && node.status === "in_progress" && (
          <span className="text-[10px] text-muted-foreground">{formatDuration(node.runningMs)}</span>
        )}
      </div>
    </div>
  );
}

function ParallelGroupLane({
  group,
  nodes,
  groupIndex,
  totalGroups,
}: {
  group: DAGGroupData;
  nodes: Map<string, DAGTaskNode>;
  groupIndex: number;
  totalGroups: number;
}) {
  const groupNodes = group.nodeIds
    .map(id => nodes.get(id))
    .filter((n): n is DAGTaskNode => !!n);

  const completedInGroup = groupNodes.filter(n => n.status === "completed").length;
  const isGroupDone = completedInGroup === groupNodes.length;
  const isGroupActive = groupNodes.some(n => n.status === "in_progress");

  return (
    <div className="relative" data-testid={`dag-group-${groupIndex}`}>
      <div className="flex items-center gap-2 mb-2">
        <div
          className={cn(
            "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border-2",
            isGroupDone && "bg-green-500 text-white border-green-500",
            isGroupActive && "bg-blue-500 text-white border-blue-500 animate-pulse",
            !isGroupDone && !isGroupActive && "bg-muted text-muted-foreground border-border"
          )}
        >
          {groupIndex + 1}
        </div>
        <span className="text-xs text-muted-foreground">
          {groupNodes.length > 1 ? `${groupNodes.length} parallel tasks` : "1 task"}
        </span>
        {groupNodes.length > 1 && (
          <Badge variant="secondary" className="text-[10px]">
            <Zap className="w-3 h-3 mr-0.5" />
            parallel
          </Badge>
        )}
        <span className="text-xs text-muted-foreground ml-auto">
          {completedInGroup}/{groupNodes.length}
        </span>
      </div>

      <div className={cn(
        "space-y-1.5 pl-3 border-l-2",
        isGroupDone && "border-green-300",
        isGroupActive && "border-blue-400",
        !isGroupDone && !isGroupActive && "border-border"
      )}>
        {groupNodes.map(node => (
          <DAGNodeCard key={node.id} node={node} />
        ))}
      </div>

      {groupIndex < totalGroups - 1 && (
        <div className="flex justify-center py-1">
          <ArrowRight className="w-4 h-4 text-muted-foreground rotate-90" />
        </div>
      )}
    </div>
  );
}

export function ParallelDAGView({ dagState, className }: ParallelDAGViewProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  const nodeMap = useMemo(() => {
    const map = new Map<string, DAGTaskNode>();
    for (const node of dagState.nodes) {
      map.set(node.id, node);
    }
    return map;
  }, [dagState.nodes]);

  const completedCount = dagState.nodes.filter(n => n.status === "completed").length;
  const totalCount = dagState.nodes.length;
  const failedCount = dagState.nodes.filter(n => n.status === "failed").length;
  const inProgressCount = dagState.nodes.filter(n => n.status === "in_progress").length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const actualSpeedup = dagState.wallClockMs > 0 && dagState.totalCpuMs > 0
    ? dagState.totalCpuMs / dagState.wallClockMs
    : dagState.metrics.estimatedSpeedup;

  return (
    <Card className={cn("border shadow-sm", className)} data-testid="parallel-dag-view">
      <CardHeader className="py-3 px-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            className="flex items-center gap-2 hover:bg-muted/50 rounded-md px-1 -mx-1"
            onClick={() => setIsExpanded(!isExpanded)}
            data-testid="button-toggle-dag"
          >
            {isExpanded ? (
              <ChevronUp className="w-4 h-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted-foreground" />
            )}
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <GitBranch className="w-4 h-4" />
              Parallel Build Pipeline
            </CardTitle>
          </button>

          <div className="flex items-center gap-3">
            {dagState.metrics.maxParallelism > 1 && (
              <Badge variant="secondary" className="text-[10px]">
                <Zap className="w-3 h-3 mr-0.5" />
                {dagState.metrics.maxParallelism}x parallel
              </Badge>
            )}
            <span className="text-sm text-muted-foreground">
              {completedCount}/{totalCount}
            </span>
            {inProgressCount > 0 && (
              <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
            )}
          </div>
        </div>

        <div className="mt-2">
          <Progress value={progressPercent} className="h-1.5" />
        </div>

        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <Zap className="w-3 h-3" />
            <span>{actualSpeedup.toFixed(1)}x speedup</span>
          </div>
          {dagState.wallClockMs > 0 && (
            <div className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{formatDuration(dagState.wallClockMs)}</span>
            </div>
          )}
          {failedCount > 0 && (
            <div className="flex items-center gap-1 text-red-500">
              <XCircle className="w-3 h-3" />
              <span>{failedCount} failed</span>
            </div>
          )}
          {inProgressCount > 0 && (
            <div className="flex items-center gap-1 text-blue-500">
              <Loader2 className="w-3 h-3" />
              <span>{inProgressCount} running</span>
            </div>
          )}
        </div>
      </CardHeader>

      {isExpanded && (
        <CardContent className="pt-0 pb-3 px-4">
          <div className="space-y-2">
            {dagState.groups.map((group, idx) => (
              <ParallelGroupLane
                key={group.index}
                group={group}
                nodes={nodeMap}
                groupIndex={idx}
                totalGroups={dagState.groups.length}
              />
            ))}
          </div>
        </CardContent>
      )}
    </Card>
  );
}
