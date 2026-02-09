import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  FolderOpen,
  Search,
  Plus,
  FileCode,
  Clock,
  MessageSquare,
  Loader2,
  Copy,
  Trash2,
  ExternalLink,
  ArrowRight,
  Activity,
  AlertCircle,
  CheckCircle2,
  GitCompare,
  LayoutGrid,
  List,
  Filter,
  SortAsc,
  MoreVertical,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useIsMobile } from "@/hooks/use-mobile";

interface GenerationStatus {
  projectId: string;
  status: "generating" | "idle" | "error" | "completed";
  phase: string | null;
  startedAt: number | null;
  completedAt: number | null;
  prompt: string | null;
  error: string | null;
}

interface ProjectSummary {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  fileCount: number;
  hasCode: boolean;
}

interface ProjectsOverviewProps {
  onSelectProject: (id: string) => void;
  onCreateProject: () => void;
  onCompareProjects?: (idA: string, idB: string) => void;
}

type SortField = "updatedAt" | "name" | "createdAt";
type SortOrder = "asc" | "desc";
type ViewMode = "grid" | "list";
type FilterStatus = "all" | "generating" | "has-code" | "empty";

export function ProjectsOverview({
  onSelectProject,
  onCreateProject,
  onCompareProjects,
}: ProjectsOverviewProps) {
  const { toast } = useToast();
  const isMobile = useIsMobile();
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

  const duplicateMutation = useMutation({
    mutationFn: async (projectId: string) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/duplicate`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Project duplicated" });
    },
    onError: () => {
      toast({ title: "Failed to duplicate", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (projectId: string) => {
      await apiRequest("DELETE", `/api/projects/${projectId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Project deleted" });
      setDeleteConfirm(null);
    },
    onError: () => {
      toast({ title: "Failed to delete", variant: "destructive" });
    },
  });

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

  const getStatusBadge = (projectId: string) => {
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

  const renderProjectCard = (project: ProjectSummary) => {
    const status = statusMap.get(project.id);
    const isGenerating = status?.status === "generating";
    const isSelected = compareSelection.includes(project.id);

    if (viewMode === "list") {
      return (
        <Card
          key={project.id}
          className={`overflow-visible hover-elevate transition-all ${isSelected ? "ring-2 ring-primary" : ""} ${compareMode ? "cursor-pointer" : ""}`}
          onClick={() => compareMode ? handleCompareToggle(project.id) : onSelectProject(project.id)}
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
                {getStatusBadge(project.id)}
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
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={(e) => e.stopPropagation()} data-testid={`button-project-menu-${project.id}`}>
                    <MoreVertical className="h-4 w-4" />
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
                    onClick={(e) => { e.stopPropagation(); setDeleteConfirm(project.id); }}
                    data-testid={`menu-delete-${project.id}`}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </Card>
      );
    }

    return (
      <Card
        key={project.id}
        className={`overflow-visible hover-elevate transition-all cursor-pointer ${isSelected ? "ring-2 ring-primary" : ""}`}
        onClick={() => compareMode ? handleCompareToggle(project.id) : onSelectProject(project.id)}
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
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute top-1 right-1 h-7 w-7"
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
                  onClick={(e) => { e.stopPropagation(); setDeleteConfirm(project.id); }}
                  data-testid={`menu-delete-${project.id}`}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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
            {getStatusBadge(project.id)}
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
            {filteredAndSorted.map(renderProjectCard)}
          </div>
        ) : (
          <div className="space-y-2" data-testid="list-projects">
            {filteredAndSorted.map(renderProjectCard)}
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
              onClick={() => deleteConfirm && deleteMutation.mutate(deleteConfirm)}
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
