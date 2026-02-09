import { useRef, useState, useMemo } from "react";
import {
  Activity,
  Clock,
  Play,
  Square,
  CheckCircle2,
  XCircle,
  Sparkles,
  AlertCircle,
  Radio,
  Search,
  Filter,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AgentEvent } from "@shared/agent-types";

export interface ActivityTabProps {
  events: AgentEvent[];
  onSelectProject: (id: string) => void;
  formatTimeAgo: (timestamp: number) => string;
}

function getEventIcon(type: AgentEvent["type"]) {
  switch (type) {
    case "queued": return <Clock className="h-3.5 w-3.5 text-muted-foreground" />;
    case "started": return <Play className="h-3.5 w-3.5 text-blue-500" />;
    case "progress": return <Activity className="h-3.5 w-3.5 text-blue-400" />;
    case "completed": return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />;
    case "failed": return <XCircle className="h-3.5 w-3.5 text-red-500" />;
    case "cancelled": return <Square className="h-3.5 w-3.5 text-amber-500" />;
    case "knowledge_shared": return <Sparkles className="h-3.5 w-3.5 text-purple-500" />;
    case "resource_warning": return <AlertCircle className="h-3.5 w-3.5 text-amber-500" />;
  }
}

const EVENT_TYPES = ["queued", "started", "completed", "failed", "cancelled", "knowledge_shared", "resource_warning"] as const;

const TYPE_COLORS: Record<string, string> = {
  queued: "bg-blue-500/10 text-blue-500",
  started: "bg-green-500/10 text-green-500",
  completed: "bg-emerald-500/10 text-emerald-500",
  failed: "bg-red-500/10 text-red-500",
  cancelled: "bg-yellow-500/10 text-yellow-500",
  knowledge_shared: "bg-purple-500/10 text-purple-500",
  resource_warning: "bg-orange-500/10 text-orange-500",
};

export function ActivityTab({ events, onSelectProject, formatTimeAgo }: ActivityTabProps) {
  const activityEndRef = useRef<HTMLDivElement>(null);
  const [activeTypes, setActiveTypes] = useState<Set<string>>(new Set());
  const [projectFilter, setProjectFilter] = useState("");

  const toggleType = (type: string) => {
    setActiveTypes(prev => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  };

  const filteredEvents = useMemo(() => {
    return events.filter(event => {
      if (activeTypes.size > 0 && !activeTypes.has(event.type)) return false;
      if (projectFilter && !event.projectName.toLowerCase().includes(projectFilter.toLowerCase())) return false;
      return true;
    });
  }, [events, activeTypes, projectFilter]);

  const hasActiveFilters = activeTypes.size > 0 || projectFilter.length > 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2" data-testid="filter-event-types">
        <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
        {EVENT_TYPES.map(type => (
          <Badge
            key={type}
            className={`cursor-pointer text-xs toggle-elevate ${activeTypes.has(type) ? `toggle-elevated ${TYPE_COLORS[type] || ""}` : "bg-muted text-muted-foreground"}`}
            onClick={() => toggleType(type)}
            data-testid={`filter-event-type-${type}`}
          >
            {type.replace("_", " ")}
          </Badge>
        ))}
      </div>

      <div className="relative">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={projectFilter}
          onChange={e => setProjectFilter(e.target.value)}
          placeholder="Filter by project name..."
          className="pl-8"
          data-testid="input-filter-project"
        />
      </div>

      {hasActiveFilters && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
          <span data-testid="text-filter-count">Showing {filteredEvents.length} of {events.length} events</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setActiveTypes(new Set()); setProjectFilter(""); }}
            data-testid="button-clear-filters"
          >
            Clear filters
          </Button>
        </div>
      )}

      {events.length === 0 ? (
        <Card className="p-8 text-center" data-testid="card-no-activity">
          <Radio className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-1">No activity yet</p>
          <p className="text-xs text-muted-foreground/70">Agent actions will appear here in real-time</p>
        </Card>
      ) : filteredEvents.length === 0 ? (
        <Card className="p-8 text-center" data-testid="card-no-matching-activity">
          <Filter className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-1">No events match your filters</p>
          <p className="text-xs text-muted-foreground/70">Try adjusting or clearing your filters</p>
        </Card>
      ) : (
        <div className="space-y-0.5" data-testid="activity-feed">
          {filteredEvents.slice().reverse().slice(0, 100).map(event => (
            <div
              key={event.id}
              className="flex items-start gap-2 py-2 px-3 rounded-md hover-elevate"
              data-testid={`event-${event.id}`}
            >
              <div className="mt-0.5 shrink-0">{getEventIcon(event.type)}</div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-foreground">{event.message}</p>
                <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted-foreground">
                  <span>{formatTimeAgo(event.timestamp)}</span>
                  <button
                    className="hover:underline"
                    onClick={() => onSelectProject(event.projectId)}
                    data-testid={`button-project-${event.id}`}
                  >
                    {event.projectName}
                  </button>
                </div>
              </div>
            </div>
          ))}
          <div ref={activityEndRef} />
        </div>
      )}
    </div>
  );
}
