import { UseMutationResult } from "@tanstack/react-query";
import {
  FileCode,
  Clock,
  MessageSquare,
  Loader2,
  Copy,
  Trash2,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  MoreVertical,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { GenerationStatus, ProjectSummary, ViewMode } from "./types";

interface ProjectCardProps {
  project: ProjectSummary;
  viewMode: ViewMode;
  statusMap: Map<string, GenerationStatus>;
  compareMode: boolean;
  compareSelection: string[];
  onSelectProject: (id: string) => void;
  onCompareToggle: (id: string) => void;
  onDeleteConfirm: (id: string) => void;
  duplicateMutation: UseMutationResult<unknown, Error, string>;
  formatTimeAgo: (timestamp: number) => string;
}

function getStatusBadge(projectId: string, statusMap: Map<string, GenerationStatus>) {
  const status = statusMap.get(projectId);
  if (!status || status.status === "idle") return null;

  switch (status.status) {
    case "generating":
      return (
        <Badge variant="secondary" className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 border gap-1" data-testid={`badge-generating-${projectId}`}>
          <Loader2 className="h-3 w-3 animate-spin" />
          {status.phase || "Generating"}
        </Badge>
      );
    case "completed":
      return (
        <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 border gap-1" data-testid={`badge-completed-${projectId}`}>
          <CheckCircle2 className="h-3 w-3" />
          Done
        </Badge>
      );
    case "error":
      return (
        <Badge variant="secondary" className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20 border gap-1" data-testid={`badge-error-${projectId}`}>
          <AlertCircle className="h-3 w-3" />
          Error
        </Badge>
      );
    default:
      return null;
  }
}

function ProjectCardMenu({
  project,
  onSelectProject,
  onDeleteConfirm,
  duplicateMutation,
  buttonClassName,
}: {
  project: ProjectSummary;
  onSelectProject: (id: string) => void;
  onDeleteConfirm: (id: string) => void;
  duplicateMutation: UseMutationResult<unknown, Error, string>;
  buttonClassName?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={buttonClassName}
          onClick={(e) => e.stopPropagation()}
          data-testid={`button-project-menu-${project.id}`}
        >
          <MoreVertical className="h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onSelectProject(project.id); }} data-testid={`menu-open-${project.id}`}>
          <ExternalLink className="h-4 w-4 mr-2" />
          Open
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={(e) => { e.stopPropagation(); duplicateMutation.mutate(project.id); }}
          disabled={duplicateMutation.isPending}
          data-testid={`menu-duplicate-${project.id}`}
        >
          <Copy className="h-4 w-4 mr-2" />
          Duplicate
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-red-600 dark:text-red-400"
          onClick={(e) => { e.stopPropagation(); onDeleteConfirm(project.id); }}
          data-testid={`menu-delete-${project.id}`}
        >
          <Trash2 className="h-4 w-4 mr-2" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ProjectCard({
  project,
  viewMode,
  statusMap,
  compareMode,
  compareSelection,
  onSelectProject,
  onCompareToggle,
  onDeleteConfirm,
  duplicateMutation,
  formatTimeAgo,
}: ProjectCardProps) {
  const status = statusMap.get(project.id);
  const isGenerating = status?.status === "generating";
  const isSelected = compareSelection.includes(project.id);

  if (viewMode === "list") {
    return (
      <Card
        key={project.id}
        className={`overflow-visible hover-elevate transition-all ${isSelected ? "ring-2 ring-primary" : ""} ${compareMode ? "cursor-pointer" : ""}`}
        onClick={() => compareMode ? onCompareToggle(project.id) : onSelectProject(project.id)}
        data-testid={`card-project-overview-${project.id}`}
      >
        <div className="flex items-center gap-3 p-3">
          <div className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 ${isGenerating ? "bg-blue-500/10" : "bg-gradient-to-br from-muted/80 to-muted"}`}>
            {isGenerating ? (
              <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
            ) : (
              <FileCode className="h-5 w-5 text-muted-foreground/40" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-medium text-foreground truncate" data-testid={`text-project-name-overview-${project.id}`}>
                {project.name}
              </h3>
              {getStatusBadge(project.id, statusMap)}
              {project.hasCode && !isGenerating && (
                <Badge variant="secondary" className="text-[10px]">
                  <FileCode className="h-2.5 w-2.5 mr-0.5" />
                  Code
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5 flex-wrap">
              {project.messageCount > 0 && (
                <span className="flex items-center gap-1">
                  <MessageSquare className="h-3 w-3" />
                  {project.messageCount}
                </span>
              )}
              {project.fileCount > 0 && (
                <span className="flex items-center gap-1">
                  <FileCode className="h-3 w-3" />
                  {project.fileCount} files
                </span>
              )}
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {formatTimeAgo(project.updatedAt)}
              </span>
            </div>
          </div>
          {!compareMode && (
            <ProjectCardMenu
              project={project}
              onSelectProject={onSelectProject}
              onDeleteConfirm={onDeleteConfirm}
              duplicateMutation={duplicateMutation}
            />
          )}
        </div>
      </Card>
    );
  }

  return (
    <Card
      key={project.id}
      className={`overflow-visible hover-elevate transition-all cursor-pointer ${isSelected ? "ring-2 ring-primary" : ""}`}
      onClick={() => compareMode ? onCompareToggle(project.id) : onSelectProject(project.id)}
      data-testid={`card-project-overview-${project.id}`}
    >
      <div className={`h-24 flex items-center justify-center rounded-t-md relative ${isGenerating ? "bg-blue-500/5" : "bg-gradient-to-br from-muted/80 to-muted"}`}>
        {isGenerating ? (
          <div className="flex flex-col items-center gap-1.5">
            <Loader2 className="h-8 w-8 text-blue-500 animate-spin" />
            <span className="text-[10px] text-blue-500 font-medium">{status?.phase || "Generating..."}</span>
          </div>
        ) : (
          <FileCode className="h-8 w-8 text-muted-foreground/30" />
        )}
        {!compareMode && (
          <ProjectCardMenu
            project={project}
            onSelectProject={onSelectProject}
            onDeleteConfirm={onDeleteConfirm}
            duplicateMutation={duplicateMutation}
            buttonClassName="absolute top-1 right-1 h-7 w-7"
          />
        )}
        {compareMode && isSelected && (
          <div className="absolute top-2 left-2 w-6 h-6 rounded-full bg-primary flex items-center justify-center">
            <CheckCircle2 className="h-4 w-4 text-primary-foreground" />
          </div>
        )}
      </div>
      <div className="p-3 space-y-1.5">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-sm font-medium text-foreground truncate flex-1" data-testid={`text-project-name-overview-${project.id}`}>
            {project.name}
          </h3>
          {getStatusBadge(project.id, statusMap)}
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
          {project.messageCount > 0 && (
            <span className="flex items-center gap-1">
              <MessageSquare className="h-3 w-3" />
              {project.messageCount}
            </span>
          )}
          {project.fileCount > 0 && (
            <span className="flex items-center gap-1">
              <FileCode className="h-3 w-3" />
              {project.fileCount}
            </span>
          )}
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatTimeAgo(project.updatedAt)}
          </span>
        </div>
      </div>
    </Card>
  );
}
