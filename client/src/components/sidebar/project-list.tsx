import { useState, useRef, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Trash2, Pencil, MoreHorizontal, Loader2 } from "lucide-react";
import type { Project } from "@shared/schema";

type ProjectListItem = Pick<Project, "id" | "name"> & Record<string, any>;

interface ProjectListProps {
  projects: ProjectListItem[];
  activeProjectId: string | null;
  activeGenerationSet: Set<string>;
  onSelectProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onRenameProject: (id: string, name: string) => void;
}

export function ProjectList({
  projects,
  activeProjectId,
  activeGenerationSet,
  onSelectProject,
  onDeleteProject,
  onRenameProject,
}: ProjectListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingId]);

  const startEditing = (project: ProjectListItem) => {
    setEditingId(project.id);
    setEditingName(project.name);
  };

  const saveEdit = () => {
    if (editingId && editingName.trim()) {
      onRenameProject(editingId, editingName.trim());
    }
    setEditingId(null);
    setEditingName("");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      saveEdit();
    } else if (e.key === "Escape") {
      cancelEdit();
    }
  };

  return (
    <ScrollArea className="h-[calc(100vh-220px)]">
      <SidebarMenu className="px-2 space-y-1">
        {projects.length === 0 ? (
          <div className="px-3 py-8 text-center text-sm text-muted-foreground">
            No projects yet.
            <br />
            Create one to get started.
          </div>
        ) : (
          projects.map((project) => (
            <SidebarMenuItem key={project.id} className="list-none">
              {editingId === project.id ? (
                <div className="flex items-center gap-1 px-2 py-1">
                  <Input
                    ref={inputRef}
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onBlur={saveEdit}
                    className="h-8 text-sm"
                    data-testid="input-project-name"
                  />
                </div>
              ) : (
                <SidebarMenuButton
                  isActive={project.id === activeProjectId}
                  onClick={() => onSelectProject(project.id)}
                  className="flex items-center justify-between w-full px-3 py-2 h-auto min-h-[36px] group/project"
                  data-testid={`button-project-${project.id}`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    {activeGenerationSet.has(project.id) && (
                      <Loader2 className="h-3.5 w-3.5 text-blue-500 animate-spin shrink-0" data-testid={`indicator-generating-${project.id}`} />
                    )}
                    <span className="truncate text-sm">{project.name}</span>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <div
                        role="button"
                        onClick={(e) => e.stopPropagation()}
                        className="h-6 w-6 flex items-center justify-center rounded opacity-0 group-hover/project:opacity-100 hover:bg-accent transition-opacity flex-shrink-0"
                        data-testid={`button-project-menu-${project.id}`}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </div>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => startEditing(project)}>
                        <Pencil className="h-4 w-4 mr-2" />
                        Rename
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => onDeleteProject(project.id)}
                        className="text-destructive"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </SidebarMenuButton>
              )}
            </SidebarMenuItem>
          ))
        )}
      </SidebarMenu>
    </ScrollArea>
  );
}
