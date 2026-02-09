import {
  Search,
  FileCode,
  Clock,
  MessageSquare,
  Loader2,
  Copy,
  Trash2,
  ExternalLink,
  CheckCircle2,
  LayoutGrid,
  List,
  Filter,
  SortAsc,
  MoreVertical,
  GitCompare,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ProjectSummary, GenerationStatus } from "@shared/agent-types";
import { BuildWithAgentButton } from "./build-with-agent-button";

export interface ProjectsTabProps {
  filteredProjects: ProjectSummary[];
  statusMap: Map<string, GenerationStatus>;
  search: string;
  filterStatus: "all" | "generating" | "has-code" | "empty";
  sortField: "updatedAt" | "name" | "createdAt";
  sortOrder: "asc" | "desc";
  viewMode: "grid" | "list";
  compareMode: boolean;
  compareSelection: string[];
  isMobile: boolean;
  onSearchChange: (value: string) => void;
  onFilterStatusChange: (value: "all" | "generating" | "has-code" | "empty") => void;
  onSortChange: (field: "updatedAt" | "name" | "createdAt", order: "asc" | "desc") => void;
  onViewModeChange: (mode: "grid" | "list") => void;
  onCompareModeCancel: () => void;
  onCompareToggle: (projectId: string) => void;
  onCompare?: () => void;
  onSelectProject: (id: string) => void;
  onDuplicate: (projectId: string) => void;
  onDeleteConfirm: (projectId: string) => void;
  formatTimeAgo: (timestamp: number) => string;
}

export function ProjectsTab({
  filteredProjects,
  statusMap,
  search,
  filterStatus,
  sortField,
  sortOrder,
  viewMode,
  compareMode,
  compareSelection,
  isMobile,
  onSearchChange,
  onFilterStatusChange,
  onSortChange,
  onViewModeChange,
  onCompareModeCancel,
  onCompareToggle,
  onCompare,
  onSelectProject,
  onDuplicate,
  onDeleteConfirm,
  formatTimeAgo,
}: ProjectsTabProps) {
  const renderProjectCard = (project: ProjectSummary) => {
    const status = statusMap.get(project.id);
    const isGenerating = status?.status === "generating";
    const isSelected = compareSelection.includes(project.id);

    if (viewMode === "list") {
      return (
        <Card
          key={project.id}
          className={`overflow-visible hover-elevate transition-all ${isSelected ? "ring-2 ring-primary" : ""} ${compareMode ? "cursor-pointer" : ""}`}
          onClick={() => compareMode ? onCompareToggle(project.id) : onSelectProject(project.id)}
          data-testid={`card-project-${project.id}`}
        >
          <div className="flex items-center gap-3 p-3">
            <div className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 ${isGenerating ? "bg-blue-500/10" : "bg-gradient-to-br from-muted/80 to-muted"}`}>
              {isGenerating ? <Loader2 className="h-5 w-5 text-blue-500 animate-spin" /> : <FileCode className="h-5 w-5 text-muted-foreground/40" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-medium text-foreground line-clamp-2" title={project.name} data-testid={`text-project-name-${project.id}`}>{project.name}</h3>
                {isGenerating && (
                  <Badge variant="secondary" className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 border gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    {status?.phase || "Building"}
                  </Badge>
                )}
                {project.hasCode && !isGenerating && (
                  <Badge variant="secondary" className="text-[10px]">
                    <FileCode className="h-2.5 w-2.5 mr-0.5" />
                    Code
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5 flex-wrap">
                {project.messageCount > 0 && (
                  <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" />{project.messageCount}</span>
                )}
                {project.fileCount > 0 && (
                  <span className="flex items-center gap-1"><FileCode className="h-3 w-3" />{project.fileCount} files</span>
                )}
                <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatTimeAgo(project.updatedAt)}</span>
              </div>
            </div>
            {!compareMode && (
              <div className="flex items-center gap-1">
                <BuildWithAgentButton
                  projectId={project.id}
                  projectName={project.name}
                  variant="ghost"
                  size="sm"
                />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" onClick={(e) => e.stopPropagation()} data-testid={`button-project-menu-${project.id}`}>
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onSelectProject(project.id); }}>
                      <ExternalLink className="h-4 w-4 mr-2" />Open
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onDuplicate(project.id); }}>
                      <Copy className="h-4 w-4 mr-2" />Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-red-600 dark:text-red-400" onClick={(e) => { e.stopPropagation(); onDeleteConfirm(project.id); }}>
                      <Trash2 className="h-4 w-4 mr-2" />Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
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
        data-testid={`card-project-${project.id}`}
      >
        <div className={`h-20 flex items-center justify-center rounded-t-md relative ${isGenerating ? "bg-blue-500/5" : "bg-gradient-to-br from-muted/80 to-muted"}`}>
          {isGenerating ? (
            <div className="flex flex-col items-center gap-1">
              <Loader2 className="h-7 w-7 text-blue-500 animate-spin" />
              <span className="text-[10px] text-blue-500 font-medium">{status?.phase || "Building..."}</span>
            </div>
          ) : (
            <FileCode className="h-7 w-7 text-muted-foreground/30" />
          )}
          {!compareMode && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="absolute top-1 right-1 h-7 w-7" onClick={(e) => e.stopPropagation()}>
                  <MoreVertical className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onSelectProject(project.id); }}>
                  <ExternalLink className="h-4 w-4 mr-2" />Open
                </DropdownMenuItem>
                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onDuplicate(project.id); }}>
                  <Copy className="h-4 w-4 mr-2" />Duplicate
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-red-600 dark:text-red-400" onClick={(e) => { e.stopPropagation(); onDeleteConfirm(project.id); }}>
                  <Trash2 className="h-4 w-4 mr-2" />Delete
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
        <div className="p-3 space-y-1">
          <h3 className="text-sm font-medium text-foreground line-clamp-2" title={project.name} data-testid={`text-project-name-grid-${project.id}`}>{project.name}</h3>
          <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
            {project.messageCount > 0 && (
              <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" />{project.messageCount}</span>
            )}
            {project.fileCount > 0 && (
              <span className="flex items-center gap-1"><FileCode className="h-3 w-3" />{project.fileCount}</span>
            )}
            <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatTimeAgo(project.updatedAt)}</span>
          </div>
          {!compareMode && (
            <BuildWithAgentButton
              projectId={project.id}
              projectName={project.name}
              variant="outline"
              size="sm"
              className="w-full mt-2"
            />
          )}
        </div>
      </Card>
    );
  };

  return (
    <div>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search projects..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9"
            data-testid="input-search-projects"
          />
        </div>
        <Select value={filterStatus} onValueChange={(v) => onFilterStatusChange(v as typeof filterStatus)}>
          <SelectTrigger className="w-[130px]" data-testid="select-filter">
            <Filter className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="generating">Building</SelectItem>
            <SelectItem value="has-code">Has Code</SelectItem>
            <SelectItem value="empty">Empty</SelectItem>
          </SelectContent>
        </Select>
        <Select value={`${sortField}-${sortOrder}`} onValueChange={(v) => {
          const [field, order] = v.split("-") as [typeof sortField, typeof sortOrder];
          onSortChange(field, order);
        }}>
          <SelectTrigger className="w-[150px]" data-testid="select-sort">
            <SortAsc className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="updatedAt-desc">Recent first</SelectItem>
            <SelectItem value="updatedAt-asc">Oldest first</SelectItem>
            <SelectItem value="name-asc">Name A-Z</SelectItem>
            <SelectItem value="name-desc">Name Z-A</SelectItem>
            <SelectItem value="createdAt-desc">Newest</SelectItem>
          </SelectContent>
        </Select>
        {!isMobile && (
          <div className="flex items-center border rounded-md">
            <Button variant="ghost" size="icon" className={`h-9 w-9 rounded-r-none ${viewMode === "grid" ? "bg-muted" : ""}`} onClick={() => onViewModeChange("grid")}>
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className={`h-9 w-9 rounded-l-none ${viewMode === "list" ? "bg-muted" : ""}`} onClick={() => onViewModeChange("list")}>
              <List className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {compareMode && (
        <Card className="mb-3 p-3 bg-primary/5 border-primary/20">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs text-foreground">Select 2 projects to compare ({compareSelection.length}/2)</span>
            <div className="flex items-center gap-2">
              {compareSelection.length === 2 && onCompare && (
                <Button variant="default" size="sm" onClick={onCompare} data-testid="button-open-compare-view">
                  <GitCompare className="h-3.5 w-3.5 mr-1" />
                  Compare
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={onCompareModeCancel} data-testid="button-cancel-compare">
                Cancel
              </Button>
            </div>
          </div>
        </Card>
      )}

      {filteredProjects.length > 0 ? (
        viewMode === "grid" || isMobile ? (
          <div className={`grid gap-3 ${isMobile ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"}`} data-testid="grid-projects">
            {filteredProjects.map(renderProjectCard)}
          </div>
        ) : (
          <div className="space-y-2" data-testid="list-projects">
            {filteredProjects.map(renderProjectCard)}
          </div>
        )
      ) : (
        <Card className="p-8 text-center">
          <FileCode className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">
            {search ? "No projects match your search" : "No projects yet"}
          </p>
        </Card>
      )}
    </div>
  );
}
