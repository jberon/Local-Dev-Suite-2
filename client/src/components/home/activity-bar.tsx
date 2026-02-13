import { Button } from "@/components/ui/button";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { ThemeToggle } from "@/components/theme-toggle";
import { Hammer, FolderTree, Database, TestTube, ListChecks, Activity, Brain, GitBranch, ImageIcon, Zap, WifiOff, BarChart3, Workflow } from "lucide-react";

interface ActivityBarProps {
  isFeatureVisible: (feature: string) => boolean;
  showFileExplorer: boolean;
  showDatabasePanel: boolean;
  showBuildProgress: boolean;
  showSelfTesting: boolean;
  showFeatureManifest: boolean;
  showProjectDashboard: boolean;
  showAIInsights: boolean;
  showIntelligenceDashboard: boolean;
  showParallelExecution: boolean;
  showSmartModel: boolean;
  showImageImport: boolean;
  showHooksConfig: boolean;
  togglePanel: (panel: string) => void;
  setPanel: (panel: string, value: boolean) => void;
  setActiveProjectId: (id: string | null) => void;
  llmConnected: boolean;
  testModeConnected: boolean;
  health: { isHealthy: boolean; consecutiveFailures: number } | null;
  checkConnection: () => void;
  isGenerating: boolean;
  isPlanning: boolean;
}

export function ActivityBar({
  isFeatureVisible,
  showFileExplorer,
  showDatabasePanel,
  showBuildProgress,
  showSelfTesting,
  showFeatureManifest,
  showProjectDashboard,
  showAIInsights,
  showIntelligenceDashboard,
  showParallelExecution,
  showSmartModel,
  showImageImport,
  showHooksConfig,
  togglePanel,
  setPanel,
  setActiveProjectId,
  llmConnected,
  testModeConnected,
  health,
  checkConnection,
  isGenerating,
  isPlanning,
}: ActivityBarProps) {
  return (
    <div className="flex flex-col w-12 min-w-[48px] border-r bg-muted/30 shrink-0">
      <div className="flex flex-col items-center py-2 gap-1">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setActiveProjectId(null)}
          title="Home"
          data-testid="button-strip-home"
        >
          <Hammer className="h-4 w-4 text-primary" />
        </Button>
      </div>

      <div className="flex flex-col items-center gap-1 py-2 border-t">
        {isFeatureVisible("file-explorer") && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showFileExplorer ? "secondary" : "ghost"}
                size="icon"
                onClick={() => togglePanel('showFileExplorer')}
                data-testid="button-strip-files"
                className={showFileExplorer ? "toggle-elevate toggle-elevated" : ""}
              >
                <FolderTree className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right" data-testid="tooltip-file-explorer">
              Files
            </TooltipContent>
          </Tooltip>
        )}
        {isFeatureVisible("database-panel") && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showDatabasePanel ? "secondary" : "ghost"}
                size="icon"
                onClick={() => togglePanel('showDatabasePanel')}
                data-testid="button-strip-database"
                className={showDatabasePanel ? "toggle-elevate toggle-elevated" : ""}
              >
                <Database className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Database</TooltipContent>
          </Tooltip>
        )}
      </div>

      <div className="mx-2 border-t border-border/40" />

      <div className="flex flex-col items-center gap-1 py-2">
        {isFeatureVisible("build-progress") && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showBuildProgress ? "secondary" : "ghost"}
                size="icon"
                onClick={() => togglePanel('showBuildProgress')}
                data-testid="button-strip-pipeline"
                className={showBuildProgress ? "toggle-elevate toggle-elevated" : ""}
              >
                <Workflow className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right" data-testid="tooltip-build-progress">
              Build progress
            </TooltipContent>
          </Tooltip>
        )}
        {isFeatureVisible("self-testing") && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showSelfTesting ? "secondary" : "ghost"}
                size="icon"
                onClick={() => togglePanel('showSelfTesting')}
                data-testid="button-strip-testing"
                className={showSelfTesting ? "toggle-elevate toggle-elevated" : ""}
              >
                <TestTube className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Testing</TooltipContent>
          </Tooltip>
        )}
        {isFeatureVisible("feature-manifest") && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showFeatureManifest ? "secondary" : "ghost"}
                size="icon"
                onClick={() => togglePanel('showFeatureManifest')}
                data-testid="button-strip-features"
                className={showFeatureManifest ? "toggle-elevate toggle-elevated" : ""}
              >
                <ListChecks className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Features</TooltipContent>
          </Tooltip>
        )}
        {isFeatureVisible("project-dashboard") && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showProjectDashboard ? "secondary" : "ghost"}
                size="icon"
                onClick={() => togglePanel('showProjectDashboard')}
                data-testid="button-strip-dashboard"
                className={showProjectDashboard ? "toggle-elevate toggle-elevated" : ""}
              >
                <Activity className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Dashboard</TooltipContent>
          </Tooltip>
        )}
      </div>

      <div className="mx-2 border-t border-border/40" />

      <div className="flex flex-col items-center gap-1 py-2">
        {isFeatureVisible("ai-insights") && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showAIInsights ? "secondary" : "ghost"}
                size="icon"
                onClick={() => togglePanel('showAIInsights')}
                data-testid="button-strip-ai-insights"
                className={showAIInsights ? "toggle-elevate toggle-elevated" : ""}
              >
                <Brain className={`h-4 w-4 ${isGenerating || isPlanning ? "text-purple-500 animate-pulse" : ""}`} />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">AI Insights</TooltipContent>
          </Tooltip>
        )}
        {isFeatureVisible("intelligence-dashboard") && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showIntelligenceDashboard ? "secondary" : "ghost"}
                size="icon"
                onClick={() => togglePanel('showIntelligenceDashboard')}
                data-testid="button-strip-intelligence"
                className={showIntelligenceDashboard ? "toggle-elevate toggle-elevated" : ""}
              >
                <BarChart3 className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Intelligence</TooltipContent>
          </Tooltip>
        )}
        {isFeatureVisible("parallel-execution") && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showParallelExecution ? "secondary" : "ghost"}
                size="icon"
                onClick={() => togglePanel('showParallelExecution')}
                data-testid="button-strip-parallel"
                className={showParallelExecution ? "toggle-elevate toggle-elevated" : ""}
              >
                <GitBranch className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Parallel</TooltipContent>
          </Tooltip>
        )}
        {isFeatureVisible("smart-model") && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showSmartModel ? "secondary" : "ghost"}
                size="icon"
                onClick={() => togglePanel('showSmartModel')}
                data-testid="button-strip-smart-model"
                className={showSmartModel ? "toggle-elevate toggle-elevated" : ""}
              >
                <Zap className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Smart Model</TooltipContent>
          </Tooltip>
        )}
      </div>

      <div className="mx-2 border-t border-border/40" />

      <div className="flex flex-col items-center gap-1 py-2">
        {isFeatureVisible("image-import") && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setPanel('showImageImport', true)}
                data-testid="button-strip-image-import"
              >
                <ImageIcon className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Import Design</TooltipContent>
          </Tooltip>
        )}
        {isFeatureVisible("hooks-config") && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showHooksConfig ? "secondary" : "ghost"}
                size="icon"
                onClick={() => togglePanel('showHooksConfig')}
                data-testid="button-strip-hooks"
                className={showHooksConfig ? "toggle-elevate toggle-elevated" : ""}
              >
                <Zap className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Hooks</TooltipContent>
          </Tooltip>
        )}
      </div>
      <div className="mt-auto flex flex-col items-center gap-1 py-2 border-t">
        {(llmConnected || testModeConnected) ? (
          <div
            className="flex items-center justify-center w-9 h-9 rounded-md"
            title={testModeConnected ? "Connected to Replit AI" : "Connected to LM Studio"}
            data-testid="indicator-strip-connected"
          >
            <div className={`w-2.5 h-2.5 rounded-full ${
              health && !health.isHealthy && health.consecutiveFailures > 0
                ? 'bg-amber-500 animate-pulse' 
                : 'bg-emerald-500'
            }`} />
          </div>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            onClick={checkConnection}
            title="Offline - Click to retry"
            data-testid="button-strip-reconnect"
          >
            <WifiOff className="h-4 w-4 text-yellow-500" />
          </Button>
        )}
        <ThemeToggle />
      </div>
    </div>
  );
}
