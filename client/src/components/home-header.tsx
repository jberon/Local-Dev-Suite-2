import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DeployButton } from "@/components/deploy-button";
import { ChevronDown, FlaskConical, Plus, GraduationCap, ShieldCheck, Cloud, ShieldOff, HelpCircle, Settings, Download, GitFork, History, Share2 } from "lucide-react";
import { ProjectForkDialog } from "@/components/project-fork-dialog";
import { IterationTimeline } from "@/components/iteration-timeline";
import { ShareDialog } from "@/components/share-dialog";
import { Link } from "wouter";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import type { Project } from "@shared/schema";
import { BuildWithAgentButton } from "@/components/agents/build-with-agent-button";
import { useExperienceLevel, type ExperienceLevel } from "@/contexts/experience-level-context";
import { useToast } from "@/hooks/use-toast";

type ProjectListItem = Pick<Project, "id" | "name"> & Record<string, any>;

interface HomeHeaderProps {
  activeProject: Project | undefined;
  activeProjectId: string | null;
  projects: ProjectListItem[];
  testModeActive: boolean;
  testModeConnected: boolean;
  llmConnected: boolean | null;
  isGenerating: boolean;
  isPlanning: boolean;
  isBuilding: boolean;
  onCreateProject: () => void;
  onSelectProject: (id: string) => void;
  onOpenShortcuts?: () => void;
  isMobile?: boolean;
}

const LEVEL_LABELS: Record<ExperienceLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export function HomeHeader({
  activeProject,
  activeProjectId,
  projects,
  testModeActive,
  testModeConnected,
  llmConnected,
  isGenerating,
  isPlanning,
  isBuilding,
  onCreateProject,
  onSelectProject,
  onOpenShortcuts,
  isMobile,
}: HomeHeaderProps) {
  const { level, setLevel } = useExperienceLevel();
  const { toast } = useToast();
  const [showFork, setShowFork] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);
  const [showShare, setShowShare] = useState(false);

  const hasFiles = activeProject?.generatedFiles && activeProject.generatedFiles.length > 0;

  const handleDownload = () => {
    if (!activeProject) return;
    toast({ title: "Downloading project...", description: `Preparing ${activeProject.name}.zip` });
    const link = document.createElement("a");
    link.href = `/api/projects/${activeProject.id}/download`;
    link.download = `${activeProject.name}.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <header className={`flex items-center justify-between gap-2 px-3 border-b border-border/40 bg-muted/30 shrink-0 ${isMobile ? 'h-12 min-h-[48px]' : 'h-9 min-h-[36px] gap-4'}`} data-testid="header-bar">
      <div className="flex items-center gap-2 min-w-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className={`flex items-center gap-1.5 min-w-0 hover-elevate rounded-md ${isMobile ? 'px-2 py-1.5 min-h-[36px]' : 'px-1.5 py-0.5'}`} data-testid="button-project-selector">
              <span className={`font-medium truncate ${isMobile ? 'text-base' : 'text-sm'}`} data-testid="text-chat-project-name">
                {activeProject?.name || "New Project"}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuItem onClick={() => onCreateProject()} data-testid="menu-new-project">
              <Plus className="h-4 w-4 mr-2" />
              New Project
            </DropdownMenuItem>
            {projects.length > 0 && <DropdownMenuSeparator />}
            {projects.map((project) => (
              <DropdownMenuItem
                key={project.id}
                onClick={() => onSelectProject(project.id)}
                className={project.id === activeProjectId ? "bg-accent" : ""}
                data-testid={`menu-project-${project.id}`}
              >
                <span className="truncate">{project.name}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {testModeActive && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge 
                variant="secondary" 
                className={`${testModeConnected ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'} border text-xs`}
                data-testid="badge-test-mode"
              >
                <FlaskConical className="w-3 h-3 mr-1" />
                Test
              </Badge>
            </TooltipTrigger>
            <TooltipContent data-testid="tooltip-test-mode">
              Use Replit AI for testing without LM Studio
            </TooltipContent>
          </Tooltip>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge
              variant="secondary"
              className={`border text-xs ${
                testModeActive && testModeConnected
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                  : llmConnected
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                    : 'bg-muted text-muted-foreground border-border'
              }`}
              data-testid="indicator-privacy-status"
            >
              {testModeActive && testModeConnected ? (
                <>
                  <Cloud className="w-3 h-3 mr-1" />
                  {!isMobile && "Cloud Provider"}
                </>
              ) : llmConnected ? (
                <>
                  <ShieldCheck className="w-3 h-3 mr-1" />
                  {!isMobile && "Running Locally"}
                </>
              ) : (
                <>
                  <ShieldOff className="w-3 h-3 mr-1" />
                  {!isMobile && "Not Connected"}
                </>
              )}
            </Badge>
          </TooltipTrigger>
          <TooltipContent data-testid="tooltip-privacy-status">
            Shows whether AI runs locally or in the cloud
          </TooltipContent>
        </Tooltip>
      </div>
      <div className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs" data-testid="button-experience-level">
                  <GraduationCap className="h-3.5 w-3.5" />
                  {!isMobile && <span>{LEVEL_LABELS[level]}</span>}
                  <ChevronDown className="h-3 w-3 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem
                  onClick={() => setLevel("beginner")}
                  className={level === "beginner" ? "bg-accent" : ""}
                  data-testid="menu-level-beginner"
                >
                  <span className="flex flex-col gap-0.5">
                    <span className="font-medium">Beginner</span>
                    <span className="text-xs text-muted-foreground">Essential features only</span>
                  </span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setLevel("intermediate")}
                  className={level === "intermediate" ? "bg-accent" : ""}
                  data-testid="menu-level-intermediate"
                >
                  <span className="flex flex-col gap-0.5">
                    <span className="font-medium">Intermediate</span>
                    <span className="text-xs text-muted-foreground">Planning, files, testing</span>
                  </span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setLevel("advanced")}
                  className={level === "advanced" ? "bg-accent" : ""}
                  data-testid="menu-level-advanced"
                >
                  <span className="flex flex-col gap-0.5">
                    <span className="font-medium">Advanced</span>
                    <span className="text-xs text-muted-foreground">All features unlocked</span>
                  </span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </TooltipTrigger>
          <TooltipContent data-testid="tooltip-experience-level">
            Control which features are visible
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Link href="/settings">
              <Button
                variant="ghost"
                size="icon"
                data-testid="button-header-settings"
              >
                <Settings className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </TooltipTrigger>
          <TooltipContent data-testid="tooltip-header-settings">
            Settings
          </TooltipContent>
        </Tooltip>
        {onOpenShortcuts && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={onOpenShortcuts}
                data-testid="button-keyboard-shortcuts"
              >
                <HelpCircle className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent data-testid="tooltip-keyboard-shortcuts">
              Keyboard shortcuts
            </TooltipContent>
          </Tooltip>
        )}
        {activeProject && hasFiles && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleDownload}
                data-testid="button-download-project"
              >
                <Download className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent data-testid="tooltip-download-project">
              Download project as zip
            </TooltipContent>
          </Tooltip>
        )}
        {activeProject && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowShare(true)}
                data-testid="button-share-project"
              >
                <Share2 className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Share project</TooltipContent>
          </Tooltip>
        )}
        {activeProject && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowFork(true)}
                data-testid="button-fork-project"
              >
                <GitFork className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Fork project</TooltipContent>
          </Tooltip>
        )}
        {activeProject && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowTimeline(true)}
                data-testid="button-iteration-timeline"
              >
                <History className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Version history</TooltipContent>
          </Tooltip>
        )}
        {activeProject && (
          <BuildWithAgentButton
            projectId={activeProject.id}
            projectName={activeProject.name}
            variant="ghost"
            size="sm"
          />
        )}
        {activeProject && (
          <DeployButton
            projectId={parseInt(activeProject.id) || 0}
            projectName={activeProject.name}
            hasBackend={true}
            hasDatabase={false}
            disabled={isGenerating || isPlanning || isBuilding}
            prominent={isMobile}
          />
        )}
      </div>
      {activeProject && (
        <ProjectForkDialog
          open={showFork}
          onOpenChange={setShowFork}
          projectId={activeProject.id}
          projectName={activeProject.name}
          onForked={(id) => onSelectProject(id)}
        />
      )}
      {activeProjectId && (
        <IterationTimeline
          open={showTimeline}
          onOpenChange={setShowTimeline}
          projectId={activeProjectId}
        />
      )}
      {activeProject && (
        <ShareDialog
          open={showShare}
          onOpenChange={setShowShare}
          projectId={activeProject.id}
          projectName={activeProject.name}
        />
      )}
    </header>
  );
}
