import { Button } from "@/components/ui/button";
import { Download, Database, BarChart3 } from "lucide-react";
import { HealthDashboard } from "@/components/health-dashboard";
import { SettingsDialog } from "@/components/sidebar/settings-dialog";
import { APP_VERSION } from "@shared/version";
import type { LLMSettings } from "@shared/schema";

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

interface SidebarFooterActionsProps {
  settings: LLMSettings;
  onUpdateSettings: (settings: LLMSettings) => void;
  onOpenDatabase?: () => void;
  onOpenAnalytics?: () => void;
}

export function SidebarFooterActions({
  settings,
  onUpdateSettings,
  onOpenDatabase,
  onOpenAnalytics,
}: SidebarFooterActionsProps) {
  return (
    <>
      <HealthDashboard />
      
      <div className="flex gap-1">
        {onOpenDatabase && (
          <Button
            variant="ghost"
            size="sm"
            className="flex-1 justify-start gap-2 h-8"
            onClick={onOpenDatabase}
            data-testid="button-sidebar-database"
          >
            <Database className="h-4 w-4" />
            <span className="text-sm">Database</span>
          </Button>
        )}
        {onOpenAnalytics && isNavFeatureAvailable("nav-analytics") && (
          <Button
            variant="ghost"
            size="sm"
            className="flex-1 justify-start gap-2 h-8"
            onClick={onOpenAnalytics}
            data-testid="button-sidebar-analytics"
          >
            <BarChart3 className="h-4 w-4" />
            <span className="text-sm">Analytics</span>
          </Button>
        )}
      </div>
      
      <SettingsDialog settings={settings} onUpdateSettings={onUpdateSettings} />

      <Button
        variant="outline"
        size="sm"
        className="w-full mt-2"
        onClick={() => window.open('https://github.com/jberon/localforge/releases/latest', '_blank')}
        data-testid="button-github-releases"
      >
        <Download className="h-4 w-4 mr-2" />
        Check for Updates
      </Button>
      <div className="text-center mt-2">
        <p className="text-xs text-muted-foreground">
          Built by Josh Beron
        </p>
        <p className="text-[10px] text-muted-foreground/60" data-testid="version-number">
          v{APP_VERSION}
        </p>
      </div>
    </>
  );
}
