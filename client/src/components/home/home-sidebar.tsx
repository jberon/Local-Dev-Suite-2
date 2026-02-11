import {
  Home,
  FolderOpen,
  BarChart3,
  Settings,
  Search,
  Plus,
  BookOpen,
  GitBranch,
  Bot,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

type ExperienceLevel = "beginner" | "intermediate" | "advanced";

function getExperienceLevel(): ExperienceLevel {
  try {
    const stored = localStorage.getItem("localforge-experience-level");
    if (stored === "beginner" || stored === "intermediate" || stored === "advanced") return stored;
  } catch {}
  return "beginner";
}

function isNavFeatureAvailable(feature: string): boolean {
  const NAV_FEATURE_LEVELS: Record<string, string> = {
    "nav-agents": "intermediate",
    "nav-analytics": "intermediate",
  };
  const LEVEL_RANK: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };
  const requiredLevel = NAV_FEATURE_LEVELS[feature];
  if (!requiredLevel) return true;
  const level = getExperienceLevel();
  return (LEVEL_RANK[level] || 0) >= (LEVEL_RANK[requiredLevel] || 0);
}

interface HomeSidebarProps {
  activeNav: string;
  onNavClick: (label: string) => void;
  onCreateProject: () => void;
}

export function HomeSidebar({
  activeNav,
  onNavClick,
  onCreateProject,
}: HomeSidebarProps) {
  return (
    <Sidebar data-testid="nav-sidebar">
      <SidebarHeader className="p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-gradient-to-br from-primary/80 to-primary flex items-center justify-center" data-testid="img-logo">
              <span className="text-white font-bold text-xs">L</span>
            </div>
          </div>
          <Button variant="ghost" size="icon" data-testid="button-nav-search">
            <Search className="h-4 w-4" />
          </Button>
        </div>
        <div className="space-y-1 mt-2">
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start gap-2"
            onClick={onCreateProject}
            data-testid="button-create-app"
          >
            <Plus className="h-4 w-4" />
            Create App
          </Button>
          <SidebarMenuButton
            className="text-xs text-muted-foreground"
            data-testid="button-import"
          >
            Import code or design
          </SidebarMenuButton>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={activeNav === "Home"}
                  onClick={() => onNavClick("Home")}
                  data-testid="nav-home"
                >
                  <Home className="h-4 w-4" />
                  <span>Home</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={activeNav === "Projects"}
                  onClick={() => onNavClick("Projects")}
                  data-testid="nav-projects"
                >
                  <FolderOpen className="h-4 w-4" />
                  <span>Projects</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              {isNavFeatureAvailable("nav-agents") && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    onClick={() => onNavClick("Agents")}
                    data-testid="nav-agents"
                  >
                    <Bot className="h-4 w-4" />
                    <span>Agents</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
              {isNavFeatureAvailable("nav-analytics") && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={activeNav === "Analytics"}
                    onClick={() => onNavClick("Analytics")}
                    data-testid="nav-analytics"
                  >
                    <BarChart3 className="h-4 w-4" />
                    <span>Analytics</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Configuration</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={activeNav === "Settings"}
                  onClick={() => onNavClick("Settings")}
                  data-testid="nav-settings"
                >
                  <Settings className="h-4 w-4" />
                  <span>Settings</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={activeNav === "GitPublishing"}
                  onClick={() => onNavClick("GitPublishing")}
                  data-testid="nav-git-publishing"
                >
                  <GitBranch className="h-4 w-4" />
                  <span>Git Publishing</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={activeNav === "Documentation"}
              onClick={() => onNavClick("Documentation")}
              data-testid="nav-learn"
            >
              <BookOpen className="h-4 w-4" />
              <span>Documentation</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
