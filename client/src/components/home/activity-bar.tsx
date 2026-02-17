import { Button } from "@/components/ui/button";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { ThemeToggle } from "@/components/theme-toggle";
import { Hammer, FolderTree, Database, TestTube, ListChecks, Activity, Brain, GitBranch, ImageIcon, Zap, WifiOff, BarChart3, Workflow, Library, GitCompare, AlertCircle, Share2, Sparkles } from "lucide-react";
import { useWorkspace } from "@/contexts/workspace-context";

interface BarItem {
  key: string;
  icon: typeof Hammer;
  label: string;
  panelKey: string;
  stateKey: string;
  feature?: string;
  iconClass?: string;
  badge?: number;
  action?: "toggle" | "set";
}

const CORE_ITEMS: BarItem[] = [
  { key: "files", icon: FolderTree, label: "Files", panelKey: "showFileExplorer", stateKey: "showFileExplorer", feature: "file-explorer" },
  { key: "database", icon: Database, label: "Database", panelKey: "showDatabasePanel", stateKey: "showDatabasePanel", feature: "database-panel" },
  { key: "versions", icon: GitCompare, label: "Versions", panelKey: "showVersionHistory", stateKey: "showVersionHistory" },
  { key: "components", icon: Library, label: "Components", panelKey: "showComponentLibrary", stateKey: "showComponentLibrary" },
];

const TOOLS_ITEMS: BarItem[] = [
  { key: "errors", icon: AlertCircle, label: "Errors", panelKey: "showErrorRecovery", stateKey: "showErrorRecovery" },
  { key: "prompt", icon: Sparkles, label: "Enhance Prompt", panelKey: "showPromptEnhancer", stateKey: "", action: "toggle" },
  { key: "share", icon: Share2, label: "Share / Export", panelKey: "showShareDialog", stateKey: "", action: "set" },
];

const ADVANCED_ITEMS: BarItem[] = [
  { key: "pipeline", icon: Workflow, label: "Build Progress", panelKey: "showBuildProgress", stateKey: "showBuildProgress", feature: "build-progress" },
  { key: "testing", icon: TestTube, label: "Testing", panelKey: "showSelfTesting", stateKey: "showSelfTesting", feature: "self-testing" },
  { key: "features", icon: ListChecks, label: "Features", panelKey: "showFeatureManifest", stateKey: "showFeatureManifest", feature: "feature-manifest" },
  { key: "dashboard", icon: Activity, label: "Dashboard", panelKey: "showProjectDashboard", stateKey: "showProjectDashboard", feature: "project-dashboard" },
  { key: "ai-insights", icon: Brain, label: "AI Insights", panelKey: "showAIInsights", stateKey: "showAIInsights", feature: "ai-insights" },
  { key: "intelligence", icon: BarChart3, label: "Intelligence", panelKey: "showIntelligenceDashboard", stateKey: "showIntelligenceDashboard", feature: "intelligence-dashboard" },
  { key: "parallel", icon: GitBranch, label: "Parallel", panelKey: "showParallelExecution", stateKey: "showParallelExecution", feature: "parallel-execution" },
  { key: "smart-model", icon: Zap, label: "Smart Model", panelKey: "showSmartModel", stateKey: "showSmartModel", feature: "smart-model" },
  { key: "image-import", icon: ImageIcon, label: "Import Design", panelKey: "showImageImport", stateKey: "", feature: "image-import", action: "set" },
  { key: "hooks", icon: Zap, label: "Hooks", panelKey: "showHooksConfig", stateKey: "showHooksConfig", feature: "hooks-config" },
];

export function ActivityBar() {
  const w = useWorkspace();
  const { isFeatureVisible, setActiveProjectId, health, checkConnection, isGenerating, isPlanning } = w;
  const { togglePanel, setPanel } = w.panels;
  const llmConnected = !!w.llmConnected;
  const testModeConnected = w.testModeConnected;
  const errorCount = w.appErrors.length;

  const panelStates: Record<string, boolean> = {
    showFileExplorer: w.panels.showFileExplorer,
    showDatabasePanel: w.panels.showDatabasePanel,
    showBuildProgress: w.panels.showBuildProgress,
    showSelfTesting: w.panels.showSelfTesting,
    showFeatureManifest: w.panels.showFeatureManifest,
    showProjectDashboard: w.panels.showProjectDashboard,
    showAIInsights: w.panels.showAIInsights,
    showIntelligenceDashboard: w.panels.showIntelligenceDashboard,
    showParallelExecution: w.panels.showParallelExecution,
    showSmartModel: w.panels.showSmartModel,
    showImageImport: w.panels.showImageImport,
    showHooksConfig: w.panels.showHooksConfig,
    showComponentLibrary: w.panels.showComponentLibrary,
    showVersionHistory: w.panels.showVersionHistory,
    showErrorRecovery: w.panels.showErrorRecovery,
  };

  const getActive = (stateKey: string): boolean => {
    if (!stateKey) return false;
    return panelStates[stateKey] ?? false;
  };

  const handleClick = (item: BarItem) => {
    if (item.action === "set") {
      setPanel(item.panelKey, true);
    } else {
      togglePanel(item.panelKey);
    }
  };

  const renderItem = (item: BarItem) => {
    if (item.feature && !isFeatureVisible(item.feature)) return null;
    const active = getActive(item.stateKey);
    const isError = item.key === "errors";
    const isAI = item.key === "ai-insights";

    return (
      <Tooltip key={item.key}>
        <TooltipTrigger asChild>
          <Button
            variant={active ? "secondary" : "ghost"}
            size="icon"
            onClick={() => handleClick(item)}
            data-testid={`button-strip-${item.key}`}
            className={`${active ? "toggle-elevate toggle-elevated" : ""} relative`}
          >
            <item.icon className={`h-4 w-4 ${
              isError && errorCount > 0 ? "text-red-500" :
              isAI && (isGenerating || isPlanning) ? "text-purple-500 animate-pulse" :
              ""
            }`} />
            {isError && errorCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-red-500 text-[9px] text-white flex items-center justify-center font-medium">
                {errorCount > 9 ? "9+" : errorCount}
              </span>
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right">{item.label}</TooltipContent>
      </Tooltip>
    );
  };

  const renderSection = (items: BarItem[], label: string) => {
    const visible = items.filter(i => !i.feature || isFeatureVisible(i.feature));
    if (visible.length === 0) return null;
    return (
      <>
        <div className="mx-2 border-t border-border/40" />
        <div className="flex flex-col items-center py-2 gap-1">
          <span className="text-[9px] uppercase tracking-wider text-muted-foreground/60 mb-0.5 select-none" data-testid={`text-section-${label.toLowerCase()}`}>
            {label}
          </span>
          {visible.map(renderItem)}
        </div>
      </>
    );
  };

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

      {renderSection(CORE_ITEMS, "Core")}
      {renderSection(TOOLS_ITEMS, "Tools")}
      {renderSection(ADVANCED_ITEMS, "More")}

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
