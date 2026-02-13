import {
  ArrowRight,
  Clock,
  MessageSquare,
  FileCode,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

function formatTimeAgo(timestamp: number) {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

interface RecentProjectsGridProps {
  projects: Array<{ id: string; name: string; updatedAt: number; messageCount?: number }>;
  onSelectProject: (id: string) => void;
  onViewAll: () => void;
}

export function RecentProjectsGrid({
  projects,
  onSelectProject,
  onViewAll,
}: RecentProjectsGridProps) {
  if (projects.length === 0) return null;

  return (
    <div className="w-full max-w-[900px] mt-8">
      <div className="flex items-center justify-between gap-2 mb-4 px-1 flex-wrap">
        <h2 className="text-lg font-semibold text-foreground" data-testid="text-recent-apps">
          Recent Apps
        </h2>
        <Button 
          variant="ghost" 
          size="sm" 
          className="gap-1 text-xs text-muted-foreground"
          onClick={onViewAll}
          data-testid="button-view-all"
        >
          View All
          <ArrowRight className="h-3 w-3" />
        </Button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {projects.map((project) => (
          <Card
            key={project.id}
            className="overflow-visible cursor-pointer hover-elevate transition-all"
            onClick={() => onSelectProject(project.id)}
            data-testid={`card-project-${project.id}`}
          >
            <div className="h-32 bg-gradient-to-br from-muted/80 to-muted flex items-center justify-center rounded-t-md">
              <FileCode className="h-10 w-10 text-muted-foreground/40" />
            </div>
            <div className="p-3 space-y-1">
              <h3 className="text-sm font-medium text-foreground truncate" data-testid={`text-project-name-${project.id}`}>
                {project.name}
              </h3>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                {(project.messageCount ?? 0) > 0 && (
                  <span className="flex items-center gap-1" data-testid={`text-message-count-${project.id}`}>
                    <MessageSquare className="h-3 w-3" />
                    {project.messageCount}
                  </span>
                )}
                <span className="flex items-center gap-1" data-testid={`text-time-ago-${project.id}`}>
                  <Clock className="h-3 w-3" />
                  {formatTimeAgo(project.updatedAt)}
                </span>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
