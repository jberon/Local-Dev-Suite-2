import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  FolderOpen,
  Search,
  Plus,
  Loader2,
  Activity,
  GitCompare,
  LayoutGrid,
  List,
  Filter,
  SortAsc,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useIsMobile } from "@/hooks/use-mobile";
import type {
  GenerationStatus,
  ProjectSummary,
  SortField,
  SortOrder,
  ViewMode,
  FilterStatus,
} from "./projects/types";
import { ProjectCard } from "./projects/project-card";
import { useProjectActions } from "./projects/use-project-actions";

interface ProjectsOverviewProps {
  onSelectProject: (id: string) => void;
  onCreateProject: () => void;
  onCompareProjects?: (idA: string, idB: string) => void;
}

export function ProjectsOverview({
  onSelectProject,
  onCreateProject,
  onCompareProjects,
}: ProjectsOverviewProps) {
  const isMobile = useIsMobile();
  const { duplicateMutation, deleteMutation } = useProjectActions();
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [sortField, setSortField] = useState<SortField>("updatedAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("all");
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [compareSelection, setCompareSelection] = useState<string[]>([]);

  const { data: projects = [], isLoading } = useQuery<ProjectSummary[]>({
    queryKey: ["/api/projects"],
  });

  const { data: generationStatuses } = useQuery<{
    activeCount: number;
    statuses: GenerationStatus[];
  }>({
    queryKey: ["/api/projects/status/generations"],
    refetchInterval: 2000,
  });

  const statusMap = useMemo(() => {
    const map = new Map<string, GenerationStatus>();
    generationStatuses?.statuses.forEach(s => map.set(s.projectId, s));
    return map;
  }, [generationStatuses]);

  const activeCount = generationStatuses?.activeCount ?? 0;

  const filteredAndSorted = useMemo(() => {
    let result = [...projects];

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(p => p.name.toLowerCase().includes(q));
    }

    if (filterStatus !== "all") {
      result = result.filter(p => {
        const status = statusMap.get(p.id);
        switch (filterStatus) {
          case "generating":
            return status?.status === "generating";
          case "has-code":
            return p.hasCode;
          case "empty":
            return !p.hasCode && p.messageCount === 0;
          default:
            return true;
        }
      });
    }

    result.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "name":
          cmp = a.name.localeCompare(b.name);
          break;
        case "createdAt":
          cmp = a.createdAt - b.createdAt;
          break;
        case "updatedAt":
        default:
          cmp = a.updatedAt - b.updatedAt;
          break;
      }
      return sortOrder === "desc" ? -cmp : cmp;
    });

    return result;
  }, [projects, search, filterStatus, sortField, sortOrder, statusMap]);

  const formatTimeAgo = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  const handleCompareToggle = (projectId: string) => {
    setCompareSelection(prev => {
      if (prev.includes(projectId)) {
        return prev.filter(id => id !== projectId);
      }
      if (prev.length >= 2) {
        return [prev[1], projectId];
      }
      return [...prev, projectId];
    });
  };

  useEffect(() => {
    if (compareSelection.length === 2 && onCompareProjects) {
      onCompareProjects(compareSelection[0], compareSelection[1]);
      setCompareSelection([]);
      setCompareMode(false);
    }
  }, [compareSelection, onCompareProjects]);

  const handleDeleteConfirm = () => {
    if (deleteConfirm) {
      deleteMutation.mutate(deleteConfirm, {
        onSuccess: () => setDeleteConfirm(null),
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24" data-testid="loader-projects-overview">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className={`${isMobile ? "px-4 pt-4 pb-20" : "p-6 max-w-[1100px] mx-auto"}`} data-testid="projects-overview">
      <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
        <div className="flex items-center gap-3">
          <h1 className={`${isMobile ? "text-xl" : "text-2xl"} font-semibold text-foreground`} data-testid="text-projects-overview-title">
            Projects Overview
          </h1>
          {activeCount > 0 && (
            <Badge variant="secondary" className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 border gap-1" data-testid="badge-active-agents">
              <Activity className="h-3 w-3 animate-pulse" />
              {activeCount} active
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {compareMode ? (
            <>
              <span className="text-xs text-muted-foreground">
                Select 2 projects to compare ({compareSelection.length}/2)
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => { setCompareMode(false); setCompareSelection([]); }}
                data-testid="button-cancel-compare"
              >
                Cancel
              </Button>
            </>
          ) : (
            <>
              {onCompareProjects && projects.length >= 2 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setCompareMode(true)}
                  data-testid="button-compare-projects"
                >
                  <GitCompare className="h-3.5 w-3.5" />
                  {!isMobile && "Compare"}
                </Button>
              )}
              <Button
                variant="default"
                size="sm"
                className="gap-1.5"
                onClick={onCreateProject}
                data-testid="button-new-project-overview"
              >
                <Plus className="h-3.5 w-3.5" />
                New Project
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
            data-testid="input-search-projects-overview"
          />
        </div>
        <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v as FilterStatus)}>
          <SelectTrigger className="w-[140px]" data-testid="select-filter-status">
            <Filter className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="generating">Generating</SelectItem>
            <SelectItem value="has-code">Has Code</SelectItem>
            <SelectItem value="empty">Empty</SelectItem>
          </SelectContent>
        </Select>
        <Select value={`${sortField}-${sortOrder}`} onValueChange={(v) => {
          const [field, order] = v.split("-") as [SortField, SortOrder];
          setSortField(field);
          setSortOrder(order);
        }}>
          <SelectTrigger className="w-[160px]" data-testid="select-sort">
            <SortAsc className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="updatedAt-desc">Recent first</SelectItem>
            <SelectItem value="updatedAt-asc">Oldest first</SelectItem>
            <SelectItem value="name-asc">Name A-Z</SelectItem>
            <SelectItem value="name-desc">Name Z-A</SelectItem>
            <SelectItem value="createdAt-desc">Newest created</SelectItem>
          </SelectContent>
        </Select>
        {!isMobile && (
          <div className="flex items-center border rounded-md">
            <Button
              variant="ghost"
              size="icon"
              className={`h-9 w-9 rounded-r-none ${viewMode === "grid" ? "bg-muted" : ""}`}
              onClick={() => setViewMode("grid")}
              data-testid="button-view-grid"
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className={`h-9 w-9 rounded-l-none ${viewMode === "list" ? "bg-muted" : ""}`}
              onClick={() => setViewMode("list")}
              data-testid="button-view-list"
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {activeCount > 0 && (
        <Card className="mb-4 p-3 bg-blue-500/5 border-blue-500/20" data-testid="card-active-generations">
          <div className="flex items-center gap-2 mb-2">
            <Activity className="h-4 w-4 text-blue-500 animate-pulse" />
            <span className="text-sm font-medium text-foreground">
              {activeCount} Active Generation{activeCount > 1 ? "s" : ""}
            </span>
          </div>
          <div className="space-y-1.5">
            {generationStatuses?.statuses
              .filter(s => s.status === "generating")
              .map(s => {
                const project = projects.find(p => p.id === s.projectId);
                return (
                  <div key={s.projectId} className="flex items-center gap-2 text-xs">
                    <Loader2 className="h-3 w-3 animate-spin text-blue-500 shrink-0" />
                    <button
                      className="text-foreground hover:underline truncate text-left"
                      onClick={() => onSelectProject(s.projectId)}
                      data-testid={`link-active-project-${s.projectId}`}
                    >
                      {project?.name || s.projectId}
                    </button>
                    <span className="text-muted-foreground shrink-0">{s.phase}</span>
                    {s.startedAt && (
                      <span className="text-muted-foreground shrink-0 ml-auto">
                        {formatTimeAgo(s.startedAt)}
                      </span>
                    )}
                  </div>
                );
              })}
          </div>
        </Card>
      )}

      {filteredAndSorted.length > 0 ? (
        viewMode === "grid" || isMobile ? (
          <div className={`grid gap-3 ${isMobile ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"}`} data-testid="grid-projects">
            {filteredAndSorted.map(project => (
              <ProjectCard
                key={project.id}
                project={project}
                viewMode={viewMode}
                statusMap={statusMap}
                compareMode={compareMode}
                compareSelection={compareSelection}
                onSelectProject={onSelectProject}
                onCompareToggle={handleCompareToggle}
                onDeleteConfirm={setDeleteConfirm}
                duplicateMutation={duplicateMutation}
                formatTimeAgo={formatTimeAgo}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-2" data-testid="list-projects">
            {filteredAndSorted.map(project => (
              <ProjectCard
                key={project.id}
                project={project}
                viewMode={viewMode}
                statusMap={statusMap}
                compareMode={compareMode}
                compareSelection={compareSelection}
                onSelectProject={onSelectProject}
                onCompareToggle={handleCompareToggle}
                onDeleteConfirm={setDeleteConfirm}
                duplicateMutation={duplicateMutation}
                formatTimeAgo={formatTimeAgo}
              />
            ))}
          </div>
        )
      ) : (
        <div className="text-center py-16" data-testid="text-no-projects-overview">
          <FolderOpen className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
          <p className="text-sm text-muted-foreground mb-4">
            {search ? "No projects match your search." : "No projects yet. Create one to get started."}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={onCreateProject}
            data-testid="button-create-first-project-overview"
          >
            <Plus className="h-4 w-4" />
            Create your first project
          </Button>
        </div>
      )}

      <div className="mt-6 flex items-center justify-between text-xs text-muted-foreground flex-wrap gap-2">
        <span data-testid="text-project-count">{projects.length} project{projects.length !== 1 ? "s" : ""} total</span>
        <span>{projects.filter(p => p.hasCode).length} with generated code</span>
      </div>

      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Project</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this project and all its generated code. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-red-600 hover:bg-red-700"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
