import { memo } from "react";
import { ChatPanel } from "@/components/chat-panel";
import { PreviewPanel } from "@/components/preview-panel";
import { FileExplorer } from "@/components/file-explorer";
import { AIThinkingPanel } from "@/components/ai-thinking-panel";
import { DreamTeamThinkingTab } from "@/components/dream-team-thinking-tab";
import { DreamTeamFullPanel } from "@/components/dream-team-full-panel";
import { MobileTabBar, type MobileTab } from "@/components/mobile-tab-bar";
import { MobileToolsPanel } from "@/components/mobile-tools-panel";
import { HomeHeader } from "@/components/home-header";
import { ErrorRecovery } from "@/components/error-recovery";
import { SuccessCelebration } from "@/components/success-celebration";
import { PlanReviewPanel } from "@/components/plan-review-panel";
import { PlanModeTaskList, PlanProgress, type PlanTask } from "@/components/plan-mode-task-list";
import { PlanModeInfo, DiscussModeInfo, type AgentMode } from "@/components/plan-build-mode-toggle";
import { TaskProgressPanel, type TaskItem } from "@/components/task-progress-panel";
import { KeyboardShortcutsDialog } from "@/components/keyboard-shortcuts-dialog";
import { CommandPalette } from "@/components/command-palette";
import { ImageImportDialog } from "@/components/image-import-dialog";
import { DatabasePanel } from "@/components/database-panel";
import { AIInsightsPanel } from "@/components/ai-insights-panel";
import { SelfTestingPanel } from "@/components/self-testing-panel";
import { SmartModelSettings } from "@/components/smart-model-settings";
import { ParallelExecutionPanel } from "@/components/parallel-execution-panel";
import { IntelligenceDashboardPanel } from "@/components/intelligence-dashboard-panel";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
import { Loader2, Globe, FolderTree, Database, TestTube, Router, Layers, Brain, Eye } from "lucide-react";
import type { Project, LLMSettings, DataModel, DreamTeamSettings as DreamTeamSettingsType, DreamTeamDiscussion, GeneratedFile } from "@shared/schema";
import type { Attachment } from "@/hooks/use-file-attachments";
import type { Action } from "@/components/action-group-row";

const MemoizedChatPanel = memo(ChatPanel);
const MemoizedPreviewPanel = memo(PreviewPanel);
const MemoizedFileExplorer = memo(FileExplorer);
const MemoizedAIThinkingPanel = memo(AIThinkingPanel);
const MemoizedDreamTeamThinkingTab = memo(DreamTeamThinkingTab);

export interface MobileHomeLayoutProps {
  activeProject: Project | undefined;
  activeProjectId: string;
  projects: Array<{
    id: string;
    name: string;
    description?: string;
    createdAt: number;
    updatedAt: number;
    messageCount: number;
    fileCount: number;
    hasCode: boolean;
  }>;
  testModeActive: boolean;
  testModeConnected: boolean;
  llmConnected: boolean | null;
  isGenerating: boolean;
  isPlanning: boolean;
  isBuilding: boolean;
  isApproving: boolean | null;
  createProject: () => void;
  shortcutsDialogOpen: boolean;
  setShortcutsDialogOpen: (open: boolean) => void;
  swipeHandlers: Record<string, any>;
  mobileTab: MobileTab;
  handleMobileTabChange: (tab: MobileTab) => void;
  lastError: { message: string; prompt?: string } | null;
  handleRetryFromError: (prompt?: string) => void;
  checkConnection: () => void;
  settings: LLMSettings;
  setSettings: (settings: LLMSettings) => void;
  orchestratorThinking: { model: string; content: string } | null;
  orchestratorPhase: string | null;
  dreamTeamExpanded: boolean;
  setDreamTeamExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  generationPhase: string | null;
  streamingCode: string;
  setStreamingCode: (code: string) => void;
  orchestratorTasks: {
    tasks: TaskItem[];
    completedCount: number;
    totalCount: number;
  };
  planTasks: PlanTask[];
  setPlanTasks: (tasks: PlanTask[]) => void;
  handleStartBuildingFromPlan: (tasks: PlanTask[], projectId?: string) => void;
  planSummary: string;
  setPlanSummary: (summary: string) => void;
  planArchitecture: string;
  setPlanArchitecture: (arch: string) => void;
  currentPlanTaskIndex: number;
  agentMode: AgentMode;
  setAgentMode: (mode: AgentMode) => void;
  currentActions: Action[];
  handleIntelligentGenerate: (content: string, dataModel?: DataModel, attachments?: Attachment[], templateTemperature?: number) => void;
  handleSendMessage: (content: string, dataModel?: DataModel, attachments?: Attachment[], templateTemperature?: number, overrideSettings?: LLMSettings) => void;
  queueStatus: any;
  discussionHistory: DreamTeamDiscussion[];
  dreamTeamSettings: DreamTeamSettingsType;
  activeDiscussion: DreamTeamDiscussion | null;
  handleDreamTeamResponse: (response: string) => void;
  isDiscussionGenerating: boolean;
  displayCode: string;
  handleApprovePlan: () => void;
  handleRejectPlan: () => void;
  handleStartBuild: () => void;
  handleDownload: () => void;
  showFileExplorer: boolean;
  showDatabasePanel: boolean;
  showAIInsights: boolean;
  showSelfTesting: boolean;
  showSmartModel: boolean;
  showParallelExecution: boolean;
  showIntelligenceDashboard: boolean;
  showImageImport: boolean;
  showHomeSettings: boolean;
  togglePanel: (panel: "showFileExplorer" | "showDatabasePanel" | "showAIInsights" | "showSelfTesting" | "showSmartModel" | "showImageImport" | "showHomeSettings" | "showQuickUndo" | "showHooksConfig" | "showFeatureManifest" | "showBuildProgress" | "showProjectDashboard" | "showParallelExecution" | "showIntelligenceDashboard") => void;
  setPanel: (panel: "showFileExplorer" | "showDatabasePanel" | "showAIInsights" | "showSelfTesting" | "showSmartModel" | "showImageImport" | "showHomeSettings" | "showQuickUndo" | "showHooksConfig" | "showFeatureManifest" | "showBuildProgress" | "showProjectDashboard" | "showParallelExecution" | "showIntelligenceDashboard", value: boolean) => void;
  selectedFile: GeneratedFile | null;
  setSelectedFile: (file: GeneratedFile | null) => void;
  showCelebration: boolean;
  setShowCelebration: (show: boolean) => void;
  webSearchPermissionPending: { message: string; needsApiKey?: boolean; pendingContent?: string } | null;
  setWebSearchPermissionPending: (pending: any) => void;
  startDreamTeamDiscussion: (title: string, context: string) => void;
  toggleTheme: () => void;
  isDarkMode: boolean;
  navigate: (path: string) => void;
  setActiveProjectId: (id: string | null) => void;
  previewReady: boolean;
}

export function MobileHomeLayout({
  activeProject,
  activeProjectId,
  projects,
  testModeActive,
  testModeConnected,
  llmConnected,
  isGenerating,
  isPlanning,
  isBuilding,
  isApproving,
  createProject,
  shortcutsDialogOpen,
  setShortcutsDialogOpen,
  swipeHandlers,
  mobileTab,
  handleMobileTabChange,
  lastError,
  handleRetryFromError,
  checkConnection,
  settings,
  setSettings,
  orchestratorThinking,
  orchestratorPhase,
  dreamTeamExpanded,
  setDreamTeamExpanded,
  generationPhase,
  streamingCode,
  setStreamingCode,
  orchestratorTasks,
  planTasks,
  setPlanTasks,
  handleStartBuildingFromPlan,
  planSummary,
  setPlanSummary,
  planArchitecture,
  setPlanArchitecture,
  currentPlanTaskIndex,
  agentMode,
  setAgentMode,
  currentActions,
  handleIntelligentGenerate,
  handleSendMessage,
  queueStatus,
  discussionHistory,
  dreamTeamSettings,
  activeDiscussion,
  handleDreamTeamResponse,
  isDiscussionGenerating,
  displayCode,
  handleApprovePlan,
  handleRejectPlan,
  handleStartBuild,
  handleDownload,
  showFileExplorer,
  showDatabasePanel,
  showAIInsights,
  showSelfTesting,
  showSmartModel,
  showParallelExecution,
  showIntelligenceDashboard,
  showImageImport,
  showHomeSettings,
  togglePanel,
  setPanel,
  selectedFile,
  setSelectedFile,
  showCelebration,
  setShowCelebration,
  webSearchPermissionPending,
  setWebSearchPermissionPending,
  startDreamTeamDiscussion,
  toggleTheme,
  isDarkMode,
  navigate,
  setActiveProjectId,
  previewReady,
}: MobileHomeLayoutProps) {
  const { toast } = useToast();

  return (
    <div className="flex flex-col h-[100dvh] w-full" data-testid="mobile-layout">
      <HomeHeader
        activeProject={activeProject}
        activeProjectId={activeProjectId}
        projects={projects}
        testModeActive={testModeActive}
        testModeConnected={testModeConnected}
        llmConnected={llmConnected}
        isGenerating={isGenerating}
        isPlanning={isPlanning}
        isBuilding={isBuilding}
        onCreateProject={() => createProject()}
        onSelectProject={(id) => setActiveProjectId(id)}
        onOpenShortcuts={() => setShortcutsDialogOpen(true)}
        isMobile
      />

      <div className="flex-1 overflow-hidden" style={{ paddingBottom: "calc(4rem + env(safe-area-inset-bottom, 0px))" }} {...swipeHandlers}>
        {mobileTab === "chat" && (
          <div className="flex flex-col h-full" data-testid="mobile-chat-view">
            {lastError && !isGenerating && (
              <div className="p-3 border-b shrink-0">
                <ErrorRecovery
                  error={lastError.message}
                  originalPrompt={lastError.prompt}
                  onRetry={handleRetryFromError}
                  onCheckConnection={checkConnection}
                  isRetrying={isGenerating}
                />
              </div>
            )}

            {settings.useDualModels && (
              <div className="px-2 py-2 shrink-0">
                <MemoizedDreamTeamThinkingTab
                  thinking={orchestratorThinking}
                  phase={orchestratorPhase}
                  isActive={isGenerating || isPlanning}
                  isExpanded={dreamTeamExpanded}
                  onToggleExpand={() => setDreamTeamExpanded(prev => !prev)}
                  compact
                />
              </div>
            )}

            {!settings.useDualModels && (isGenerating || isPlanning) && (
              <div className="px-2 py-2 shrink-0">
                <MemoizedAIThinkingPanel
                  phase={orchestratorPhase}
                  thinking={orchestratorThinking}
                  generationPhase={generationPhase}
                  isActive={isGenerating || isPlanning}
                  streamingCode={streamingCode}
                />
              </div>
            )}

            {orchestratorTasks.tasks.length > 0 && (
              <div className="px-2 pb-2 shrink-0">
                <TaskProgressPanel
                  tasks={orchestratorTasks.tasks}
                  completedCount={orchestratorTasks.completedCount}
                  totalCount={orchestratorTasks.totalCount}
                  isVisible={true}
                />
              </div>
            )}

            {planTasks.length > 0 && !isBuilding && (
              <div className="p-3 border-b bg-muted/30 shrink-0">
                <PlanModeTaskList
                  tasks={planTasks}
                  onTasksChange={setPlanTasks}
                  onStartBuilding={handleStartBuildingFromPlan}
                  onEditPlan={() => {
                    setPlanTasks([]);
                    setPlanSummary("");
                    setPlanArchitecture("");
                  }}
                  isBuilding={isBuilding}
                  summary={planSummary}
                  architecture={planArchitecture}
                />
              </div>
            )}

            {isBuilding && planTasks.length > 0 && currentPlanTaskIndex >= 0 && (
              <div className="p-3 border-b bg-muted/30 shrink-0">
                <PlanProgress
                  tasks={planTasks}
                  currentTaskIndex={currentPlanTaskIndex}
                />
              </div>
            )}

            {agentMode === "plan" && planTasks.length === 0 && !isPlanning && (
              <div className="p-3 border-b shrink-0">
                <PlanModeInfo />
              </div>
            )}

            {agentMode === "discuss" && (
              <div className="p-3 border-b shrink-0">
                <DiscussModeInfo />
              </div>
            )}

            <div className="flex-1 overflow-hidden">
              <MemoizedChatPanel
                messages={activeProject?.messages || []}
                isLoading={isGenerating || isPlanning}
                loadingPhase={generationPhase}
                currentActions={currentActions}
                onSendMessage={handleIntelligentGenerate}
                llmConnected={llmConnected}
                onCheckConnection={checkConnection}
                queueStatus={queueStatus}
                agentMode={agentMode}
                onAgentModeChange={setAgentMode}
                isModeDisabled={isGenerating || isPlanning || isBuilding}
                completedDiscussions={discussionHistory}
                dreamTeamSettings={dreamTeamSettings}
                onViewTeamDiscussion={() => handleMobileTabChange("team")}
                isBuilding={isBuilding}
                projectId={activeProjectId}
              />
            </div>
          </div>
        )}

        {mobileTab === "preview" && (
          <div className="flex flex-col h-full" data-testid="mobile-preview-view">
            {!displayCode && !isGenerating && !isPlanning && (!activeProject?.messages || activeProject.messages.length === 0) && !activeProject?.plan && (!activeProject?.generatedFiles || activeProject.generatedFiles.length === 0) ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <Eye className="h-10 w-10 text-muted-foreground/40 mb-3" />
                <p className="text-sm text-muted-foreground">No preview yet</p>
                <p className="text-xs text-muted-foreground/70 mt-1">Start a conversation in Chat to generate your app</p>
              </div>
            ) : activeProject?.plan && !displayCode && !isBuilding ? (
              <div className="h-full max-w-lg mx-auto p-4 overflow-y-auto">
                <PlanReviewPanel
                  plan={activeProject.plan}
                  onApprove={handleApprovePlan}
                  onReject={handleRejectPlan}
                  onBuild={handleStartBuild}
                  isApproving={isApproving ?? false}
                  isBuilding={isBuilding}
                />
              </div>
            ) : !displayCode && isGenerating ? (
              <div className="flex flex-col items-center justify-center h-full">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mb-4" />
                <p className="text-sm font-medium text-foreground" data-testid="text-app-starting-mobile">Your app is starting</p>
                {generationPhase && (
                  <p className="text-xs text-muted-foreground mt-2">{generationPhase}</p>
                )}
              </div>
            ) : (
              <MemoizedPreviewPanel
                code={displayCode}
                isGenerating={isGenerating}
                onDownload={handleDownload}
                generatedFiles={activeProject?.generatedFiles}
                projectName={activeProject?.name || "My Project"}
                lastPrompt={activeProject?.lastPrompt}
                dataModel={activeProject?.dataModel}
                validation={activeProject?.validation}
                projectId={activeProjectId || undefined}
                settings={settings}
                onRegenerate={(prompt, dataModel) => {
                  if (activeProject && dataModel) {
                    handleSendMessage(prompt, dataModel);
                  }
                }}
                onCodeUpdate={(newCode) => {
                  setStreamingCode(newCode);
                  queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
                }}
                onFilesUpdate={() => {
                  queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
                }}
              />
            )}
          </div>
        )}

        {mobileTab === "team" && (
          <div className="flex flex-col h-full" data-testid="mobile-team-view">
            <DreamTeamFullPanel
              settings={dreamTeamSettings}
              activeDiscussion={activeDiscussion}
              discussionHistory={discussionHistory}
              onUserResponse={handleDreamTeamResponse}
              isGenerating={isDiscussionGenerating}
            />
          </div>
        )}

        {mobileTab === "tools" && (
          <MobileToolsPanel
            llmConnected={llmConnected ?? false}
            testModeConnected={testModeConnected}
            isGenerating={isGenerating}
            isPlanning={isPlanning}
            onOpenFiles={() => togglePanel('showFileExplorer')}
            onOpenDatabase={() => togglePanel('showDatabasePanel')}
            onOpenAIInsights={() => togglePanel('showAIInsights')}
            onOpenSelfTesting={() => togglePanel('showSelfTesting')}
            onOpenSmartModel={() => togglePanel('showSmartModel')}
            onOpenImageImport={() => setPanel('showImageImport', true)}
            onOpenSettings={() => setPanel('showHomeSettings', true)}
            onCheckConnection={checkConnection}
            onNavigateHome={() => setActiveProjectId(null)}
            onNavigateAnalytics={() => navigate("/analytics")}
          />
        )}
      </div>

      <MobileTabBar
        activeTab={mobileTab}
        onTabChange={handleMobileTabChange}
        hasCode={!!displayCode}
        isGenerating={isGenerating}
        hasActiveDiscussion={!!activeDiscussion}
        previewReady={previewReady && mobileTab !== "preview"}
      />

      <Sheet open={showFileExplorer} onOpenChange={(v) => setPanel('showFileExplorer', v)}>
        <SheetContent side="left" className="w-full max-w-full sm:max-w-sm p-0">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2 text-sm">
              <FolderTree className="h-4 w-4 text-muted-foreground" />
              Files
            </SheetTitle>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto h-[calc(100dvh-57px)]">
            {activeProject?.generatedFiles && activeProject.generatedFiles.length > 0 ? (
              <MemoizedFileExplorer
                files={activeProject.generatedFiles}
                selectedFile={selectedFile}
                onSelectFile={setSelectedFile}
                isGenerating={isGenerating}
                className="h-full"
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-64 p-4 text-center">
                <FolderTree className="h-8 w-8 text-muted-foreground/50 mb-2" />
                <p className="text-sm text-muted-foreground">No files generated yet</p>
                <p className="text-xs text-muted-foreground/70 mt-1">Start a conversation to generate your app</p>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <SuccessCelebration show={showCelebration} onComplete={() => setShowCelebration(false)} />

      <AlertDialog
        open={!!webSearchPermissionPending}
        onOpenChange={(open) => !open && setWebSearchPermissionPending(null)}
      >
        <AlertDialogContent className="max-w-[calc(100vw-2rem)]">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-emerald-500" />
              Enable Web Search?
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3">
              <p>{webSearchPermissionPending?.message}</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setWebSearchPermissionPending(null);
                toast({ title: "Continuing without web search" });
              }}
              data-testid="button-skip-web-search-mobile"
            >
              Continue Without
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (webSearchPermissionPending?.needsApiKey) {
                  toast({ title: "Add API Key", description: "Open Settings to add your Serper.dev API key" });
                } else {
                  const newSettings = { ...settings, webSearchEnabled: true };
                  setSettings(newSettings);
                  toast({ title: "Web Search Enabled" });
                  if (webSearchPermissionPending?.pendingContent) {
                    const content = webSearchPermissionPending.pendingContent;
                    setTimeout(() => { handleSendMessage(content); }, 500);
                  }
                }
                setWebSearchPermissionPending(null);
              }}
              data-testid="button-enable-web-search-mobile"
            >
              Enable
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <KeyboardShortcutsDialog
        open={shortcutsDialogOpen}
        onOpenChange={setShortcutsDialogOpen}
      />
      <CommandPalette
        onNewProject={() => createProject()}
        onDownload={activeProject ? handleDownload : undefined}
        onOpenSettings={() => setPanel('showHomeSettings', true)}
        onOpenDreamTeam={() => {}}
        onRefreshConnection={checkConnection}
        onToggleTheme={toggleTheme}
        onConsultTeam={dreamTeamSettings.enabled && activeProject ? () => startDreamTeamDiscussion(activeProject.name, "General consultation") : undefined}
        hasActiveProject={!!activeProject}
        isGenerating={isGenerating || isPlanning}
        isDarkMode={isDarkMode}
      />

      <Sheet open={showDatabasePanel} onOpenChange={(v) => setPanel('showDatabasePanel', v)}>
        <SheetContent side="right" className="w-full max-w-full sm:max-w-[1200px] p-0">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Database Explorer
            </SheetTitle>
          </SheetHeader>
          <div className="h-[calc(100dvh-60px)]">
            <DatabasePanel />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showAIInsights} onOpenChange={(v) => setPanel('showAIInsights', v)}>
        <SheetContent side="right" className="w-full max-w-full sm:max-w-[450px] p-0">
          <div className="h-full">
            <AIInsightsPanel
              projectId={activeProjectId || undefined}
              isThinking={isGenerating || isPlanning}
              onClose={() => setPanel('showAIInsights', false)}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showSelfTesting} onOpenChange={(v) => setPanel('showSelfTesting', v)}>
        <SheetContent side="right" className="w-full max-w-full sm:max-w-[500px] p-0">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2">
              <TestTube className="h-5 w-5" />
              Self-Testing
            </SheetTitle>
          </SheetHeader>
          <div className="h-[calc(100dvh-60px)] overflow-y-auto p-4">
            <SelfTestingPanel
              projectId={activeProjectId || "default"}
              code={activeProject?.generatedCode || streamingCode || undefined}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showSmartModel} onOpenChange={(v) => setPanel('showSmartModel', v)}>
        <SheetContent side="right" className="w-full max-w-full sm:max-w-[500px] p-0">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2">
              <Router className="h-5 w-5" />
              Smart Model Routing
            </SheetTitle>
          </SheetHeader>
          <div className="h-[calc(100dvh-60px)] overflow-y-auto p-4">
            <SmartModelSettings />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showParallelExecution} onOpenChange={(v) => setPanel('showParallelExecution', v)}>
        <SheetContent side="right" className="w-full max-w-full sm:max-w-[420px] p-0">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2">
              <Layers className="h-5 w-5" />
              Parallel Execution
            </SheetTitle>
          </SheetHeader>
          <div className="h-[calc(100dvh-60px)] overflow-y-auto p-4">
            <ParallelExecutionPanel />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showIntelligenceDashboard} onOpenChange={(v) => setPanel('showIntelligenceDashboard', v)}>
        <SheetContent side="right" className="w-full max-w-full sm:max-w-[420px] p-0">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5" />
              Intelligence Dashboard
            </SheetTitle>
          </SheetHeader>
          <div className="h-[calc(100dvh-60px)] overflow-y-auto p-4">
            <IntelligenceDashboardPanel />
          </div>
        </SheetContent>
      </Sheet>

      <ImageImportDialog
        projectId={activeProjectId || "default"}
        open={showImageImport}
        onOpenChange={(v) => setPanel('showImageImport', v)}
        onCodeGenerated={(prompt) => {
          setPanel('showImageImport', false);
          toast({ title: "Design analyzed", description: "Code generation prompt ready." });
        }}
      />
    </div>
  );
}