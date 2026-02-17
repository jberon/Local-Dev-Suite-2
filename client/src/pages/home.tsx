import { useState, useCallback, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { SuccessCelebration } from "@/components/success-celebration";
import { CommandPalette } from "@/components/command-palette";
import { type AgentMode } from "@/components/plan-build-mode-toggle";
import { HomeHeader } from "@/components/home-header";
import { KeyboardShortcutsDialog, useKeyboardShortcutsDialog } from "@/components/keyboard-shortcuts-dialog";
import { HomePanelsProvider, useHomePanels } from "@/contexts/home-panels-context";
import { GenerationProvider, useGeneration } from "@/contexts/generation-context";
import { useExperienceLevel } from "@/contexts/experience-level-context";
import { type MobileTab } from "@/components/mobile-tab-bar";
import { MobileHomeLayout } from "@/components/mobile-home-layout";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSwipeGesture } from "@/hooks/use-swipe";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/hooks/use-theme";
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts";
import { useLLMConnection } from "@/hooks/use-llm-connection";
import { useProjectMutations } from "@/hooks/use-project-mutations";
import { usePlanBuild } from "@/hooks/use-plan-build";
import { useSessionPersistence } from "@/hooks/use-session-persistence";
import { useGenerationOrchestrator } from "@/hooks/use-generation-orchestrator";
import { useHomeHandlers } from "@/hooks/use-home-handlers";
import { useLocation } from "wouter";
import type { Project, LLMSettings, DataModel, DualModelSettings as DualModelSettingsType, DreamTeamSettings as DreamTeamSettingsType, DreamTeamDiscussion, GeneratedFile } from "@shared/schema";
import { defaultDreamTeamPersonas } from "@shared/schema";
import { ActivityBar } from "@/components/home/activity-bar";
import { HomeSettingsDialog } from "@/components/home/home-settings-dialog";
import { WebSearchDialog } from "@/components/home/web-search-dialog";
import { SidePanels } from "@/components/home/side-panels";
import { DesktopChatPanel } from "@/components/home/desktop-chat-panel";
import { DesktopContentPanel } from "@/components/home/desktop-content-panel";
import { HomeNoProject } from "@/components/home/home-no-project";
import { SetupWizard } from "@/components/setup-wizard";
import { GuidedPromptEnhancer } from "@/components/guided-prompt-enhancer";
import { LivePreviewIndicator } from "@/components/live-preview-indicator";
import type { ErrorEntry } from "@/components/error-recovery-panel";
import { queryClient } from "@/lib/queryClient";


export default function Home() {
  return (
    <GenerationProvider>
      <HomePanelsProvider>
        <HomeInner />
      </HomePanelsProvider>
    </GenerationProvider>
  );
}

function HomeInner() {
  const { toast } = useToast();
  const { isDarkMode, toggleTheme } = useTheme();
  const { isFeatureVisible } = useExperienceLevel();
  const [, navigate] = useLocation();
  const isMobile = useIsMobile();
  const shortcutsDialog = useKeyboardShortcutsDialog();
  const [showWizard, setShowWizard] = useState(() => {
    return !localStorage.getItem("onboarding-complete");
  });
  const [mobileTab, setMobileTab] = useState<MobileTab>("chat");
  const [previewReady, setPreviewReady] = useState(false);
  const TAB_ORDER: MobileTab[] = ["chat", "preview", "team", "tools"];
  const handleMobileTabChange = useCallback((tab: MobileTab) => {
    setMobileTab(tab);
    if (tab === "preview") setPreviewReady(false);
  }, []);
  const swipeHandlers = useSwipeGesture({
    onSwipeLeft: () => {
      const idx = TAB_ORDER.indexOf(mobileTab);
      if (idx < TAB_ORDER.length - 1) handleMobileTabChange(TAB_ORDER[idx + 1]);
    },
    onSwipeRight: () => {
      const idx = TAB_ORDER.indexOf(mobileTab);
      if (idx > 0) handleMobileTabChange(TAB_ORDER[idx - 1]);
    },
    threshold: 80,
  });
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const {
    isGenerating, setIsGenerating,
    generationPhase, setGenerationPhase,
    streamingCode, setStreamingCode,
    showCelebration, setShowCelebration,
    lastError, setLastError,
  } = useGeneration();
  const {
    showQuickUndo, showFileExplorer, showDatabasePanel,
    showAIInsights, showSelfTesting, showSmartModel,
    showImageImport, showHomeSettings, showHooksConfig,
    showFeatureManifest, showBuildProgress, showProjectDashboard,
    showParallelExecution, showIntelligenceDashboard,
    showComponentLibrary, showVersionHistory, showErrorRecovery,
    showPromptEnhancer, showShareDialog,
    togglePanel, setPanel,
  } = useHomePanels();
  const [centerTab, setCenterTab] = useState<"preview" | "console" | "team">("preview");
  const [appErrors, setAppErrors] = useState<ErrorEntry[]>([]);
  const [isFixingError, setIsFixingError] = useState(false);
  const [promptEnhancerInput, setPromptEnhancerInput] = useState("");
  const [livePreviewEnabled, setLivePreviewEnabled] = useState(true);
  const [selectedFile, setSelectedFile] = useState<GeneratedFile | null>(null);
  const [settings, setSettings] = useState<LLMSettings>({
    endpoint: "http://localhost:1234/v1",
    model: "",
    temperature: 0.7,
    useDualModels: true,
    plannerModel: "",
    plannerTemperature: 0.3,
    builderModel: "",
    builderTemperature: 0.5,
    webSearchEnabled: false,
    serperApiKey: "",
    productionMode: true,
  });
  
  const planBuild = usePlanBuild();
  const {
    agentMode, setAgentMode,
    planTasks, setPlanTasks,
    planSummary, setPlanSummary,
    planArchitecture, setPlanArchitecture,
    currentPlanTaskIndex, setCurrentPlanTaskIndex,
    isPlanning, setIsPlanning,
    isBuilding, setIsBuilding,
    isApproving, setIsApproving,
    streamingPlan, setStreamingPlan,
    detectedIntent, setDetectedIntent,
    autoRouting, setAutoRouting,
    orchestratorPhase, setOrchestratorPhase,
    orchestratorThinking, setOrchestratorThinking,
    orchestratorTasks, setOrchestratorTasks,
  } = planBuild;
  const { restoredSession } = useSessionPersistence({
    activeProjectId,
    agentMode,
  });

  useEffect(() => {
    if (restoredSession) {
      if (restoredSession.activeProjectId) {
        setActiveProjectId(restoredSession.activeProjectId);
      }
      if (restoredSession.agentMode) {
        setAgentMode(restoredSession.agentMode as AgentMode);
      }
      toast({
        title: "Session restored from earlier",
        description: "Your previous session has been restored.",
      });
    }
  }, []);

  const [dreamTeamExpanded, setDreamTeamExpanded] = useState(!isMobile);
  useEffect(() => {
    if (isMobile) setDreamTeamExpanded(false);
  }, [isMobile]);
  const [dualModelSettings, setDualModelSettings] = useState<DualModelSettingsType>({
    mode: "auto",
    planner: {
      endpoint: "http://localhost:1234/v1",
      model: "",
      temperature: 0.2,
    },
    builder: {
      endpoint: "http://localhost:1234/v1",
      model: "",
      temperature: 0.4,
    },
  });

  const [dreamTeamSettings, setDreamTeamSettings] = useState<DreamTeamSettingsType>({
    enabled: true,
    pauseOnMajorDecisions: false,
    discussionDepth: "balanced",
    personas: [...defaultDreamTeamPersonas],
  });
  const [activeDiscussion, setActiveDiscussion] = useState<DreamTeamDiscussion | null>(null);
  const [discussionHistory, setDiscussionHistory] = useState<DreamTeamDiscussion[]>([]);
  const [pendingGeneration, setPendingGeneration] = useState<{
    content: string;
    dataModel?: DataModel;
    usePlanner: boolean;
  } | null>(null);

  const { data: projects = [] } = useQuery<Array<{
    id: string;
    name: string;
    description?: string;
    createdAt: number;
    updatedAt: number;
    messageCount: number;
    fileCount: number;
    hasCode: boolean;
  }>>({
    queryKey: ["/api/projects"],
  });

  const { data: activeProject } = useQuery<Project>({
    queryKey: ["/api/projects", activeProjectId],
    enabled: !!activeProjectId,
  });

  const {
    isConnected: llmConnected,
    loadedModel,
    availableModels,
    queueStatus,
    health,
    telemetry,
    isChecking: isCheckingConnection,
    testModeActive,
    testModeConnected,
    checkConnection,
  } = useLLMConnection({
    endpoint: settings.endpoint,
    model: settings.model,
    pollInterval: 30000,
  });

  useEffect(() => {
    if (llmConnected) {
      setLastError(null);
    }
  }, [llmConnected]);

  useEffect(() => {
    setPanel('showQuickUndo', false);
  }, [activeProjectId]);


  const {
    createProject,
    deleteProject,
    renameProject,
    updateProjectName,
    isCreating: isCreatingProject,
  } = useProjectMutations({
    onProjectCreated: (project) => setActiveProjectId(project.id),
    onProjectDeleted: (deletedId) => {
      if (activeProjectId === deletedId) {
        setActiveProjectId(null);
      }
    },
    activeProjectId,
  });

  const shortcuts = useMemo(() => [
    {
      key: "n",
      cmdOrCtrl: true,
      action: () => createProject(),
      description: "New project",
    },
    {
      key: "s",
      cmdOrCtrl: true,
      action: () => {
        if (activeProject) {
          toast({
            title: "Project saved",
            description: "All changes are automatically saved.",
          });
        } else {
          toast({
            title: "No project selected",
            description: "Select or create a project first.",
          });
        }
      },
      description: "Save project",
    },
  ], [createProject, activeProject, toast]);

  useKeyboardShortcuts(shortcuts);

  const {
    handleSendMessage,
    handleCreatePlan,
    handleApprovePlan,
    handleRejectPlan,
    handleStartBuild,
    handleStartBuildingFromPlan,
    handleDreamTeamResponse,
    startDreamTeamDiscussion,
    currentActions,
    webSearchPermissionPending,
    setWebSearchPermissionPending,
    isDiscussionGenerating,
    generationRequestRef,
  } = useGenerationOrchestrator({
    activeProjectId,
    setActiveProjectId,
    settings,
    projects,
    dualModelSettings,
    dreamTeamSettings,
    activeDiscussion,
    setActiveDiscussion,
    discussionHistory,
    setDiscussionHistory,
    pendingGeneration,
    setPendingGeneration,
    isMobile,
    setPreviewReady,
    handleMobileTabChange,
    setCenterTab,
    planBuild: {
      setOrchestratorPhase,
      setOrchestratorThinking,
      setOrchestratorTasks,
      setIsPlanning,
      setIsBuilding,
      setIsApproving,
      setStreamingPlan,
      setDetectedIntent,
      setAgentMode,
      setCurrentPlanTaskIndex,
      setPlanTasks,
    },
  });

  const {
    handleIntelligentGenerate,
    handleDownload,
    handleRetryFromError,
  } = useHomeHandlers({
    activeProjectId,
    setActiveProjectId,
    activeProject,
    settings,
    streamingCode,
    isGenerating,
    setIsGenerating,
    setGenerationPhase,
    setStreamingCode,
    lastError,
    setLastError,
    agentMode,
    autoRouting,
    dualModelSettings,
    dreamTeamSettings,
    llmConnected,
    testModeActive,
    testModeConnected,
    setIsPlanning,
    setStreamingPlan,
    setPlanTasks,
    setPlanSummary,
    setPlanArchitecture,
    setDetectedIntent,
    setPendingGeneration,
    handleSendMessage,
    handleCreatePlan,
    handleStartBuildingFromPlan,
    startDreamTeamDiscussion,
    toast,
    generationPhase,
  });

  useEffect(() => {
    if (lastError && lastError.message) {
      setAppErrors(prev => {
        const isDuplicate = prev.some(e => e.message === lastError.message && (Date.now() - e.timestamp) < 30000);
        if (isDuplicate) return prev;
        const newError: ErrorEntry = {
          id: `err-${Date.now()}`,
          type: "generation",
          message: lastError.message,
          timestamp: Date.now(),
        };
        return [...prev, newError];
      });
    }
  }, [lastError]);

  useEffect(() => {
    if (showCelebration && activeProjectId && activeProject?.generatedCode) {
      try {
        const storageKey = `localforge-project-versions-${activeProjectId}`;
        const existing = JSON.parse(localStorage.getItem(storageKey) || '[]');
        const autoVersion = {
          id: `v-${Date.now()}`,
          name: `Auto-save #${existing.length + 1}`,
          timestamp: Date.now(),
          code: activeProject.generatedCode,
          files: (activeProject.generatedFiles || []).map((f: any) => ({ path: f.path, content: f.content })),
          prompt: activeProject.lastPrompt || '',
        };
        existing.push(autoVersion);
        const trimmed = existing.slice(-50);
        localStorage.setItem(storageKey, JSON.stringify(trimmed));
      } catch {
      }
    }
  }, [showCelebration, activeProjectId, activeProject]);

  const handleFixError = useCallback(async (error: ErrorEntry, suggestion: string) => {
    setIsFixingError(true);
    try {
      const fixPrompt = `Fix this error: ${error.message}. ${suggestion}`;
      await handleSendMessage(fixPrompt);
      setAppErrors(prev => prev.filter(e => e.id !== error.id));
    } finally {
      setIsFixingError(false);
    }
  }, [handleSendMessage]);

  const handleDismissError = useCallback((errorId: string) => {
    setAppErrors(prev => prev.filter(e => e.id !== errorId));
  }, []);

  const handleDismissAllErrors = useCallback(() => {
    setAppErrors([]);
  }, []);

  const handleRestoreVersion = useCallback(async (code: string, files: Array<{ path: string; content: string }>) => {
    if (!activeProjectId) return;
    try {
      const generatedFiles = files.map(f => ({ path: f.path, content: f.content, language: f.path.split('.').pop() || 'tsx' }));
      const response = await fetch(`/api/projects/${activeProjectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ generatedCode: code, generatedFiles }),
      });
      if (response.ok) {
        setStreamingCode(code);
        queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
        queryClient.invalidateQueries({ queryKey: ["/api/projects", activeProjectId] });
        toast({ title: "Version restored", description: "The selected version has been restored." });
      }
    } catch {
      toast({ title: "Restore failed", description: "Could not restore the selected version." });
    }
  }, [activeProjectId, setStreamingCode, toast]);

  const handleUseComponentInPrompt = useCallback((ref: string) => {
    toast({ title: "Component reference copied", description: ref });
  }, [toast]);

  const displayCode = isGenerating ? streamingCode : (activeProject?.generatedCode || "");

  if (!activeProjectId) {
    return (
      <>
        <HomeNoProject
          projects={projects}
          createProject={() => createProject()}
          setActiveProjectId={setActiveProjectId}
          setAgentMode={setAgentMode}
          handleIntelligentGenerate={handleIntelligentGenerate}
          isGenerating={isGenerating}
          isPlanning={isPlanning}
          llmConnected={llmConnected}
          testModeActive={testModeActive}
          testModeConnected={testModeConnected}
          showHomeSettings={showHomeSettings}
          showHooksConfig={showHooksConfig}
          showFeatureManifest={showFeatureManifest}
          showBuildProgress={showBuildProgress}
          showProjectDashboard={showProjectDashboard}
          setPanel={setPanel}
          settings={settings}
          setSettings={setSettings}
          checkConnection={checkConnection}
          toggleTheme={toggleTheme}
          isDarkMode={isDarkMode}
          navigate={navigate}
          toast={toast}
          activeProjectId={activeProjectId}
        />
        <SetupWizard
          open={showWizard}
          onOpenChange={setShowWizard}
          onComplete={() => {
            setShowWizard(false);
            localStorage.setItem("onboarding-complete", "true");
          }}
        />
      </>
    );
  }

  if (isMobile) {
    return (
      <>
      <MobileHomeLayout
        activeProject={activeProject}
        activeProjectId={activeProjectId}
        projects={projects}
        testModeActive={testModeActive}
        testModeConnected={testModeConnected}
        llmConnected={llmConnected}
        isGenerating={isGenerating}
        isPlanning={isPlanning}
        isBuilding={isBuilding}
        isApproving={isApproving}
        createProject={() => createProject()}
        shortcutsDialogOpen={shortcutsDialog.open}
        setShortcutsDialogOpen={shortcutsDialog.setOpen}
        swipeHandlers={swipeHandlers}
        mobileTab={mobileTab}
        handleMobileTabChange={handleMobileTabChange}
        lastError={lastError}
        handleRetryFromError={handleRetryFromError}
        checkConnection={checkConnection}
        settings={settings}
        setSettings={setSettings}
        orchestratorThinking={orchestratorThinking}
        orchestratorPhase={orchestratorPhase}
        dreamTeamExpanded={dreamTeamExpanded}
        setDreamTeamExpanded={setDreamTeamExpanded}
        generationPhase={generationPhase}
        streamingCode={streamingCode}
        setStreamingCode={setStreamingCode}
        orchestratorTasks={orchestratorTasks}
        planTasks={planTasks}
        setPlanTasks={setPlanTasks}
        handleStartBuildingFromPlan={handleStartBuildingFromPlan}
        planSummary={planSummary}
        setPlanSummary={setPlanSummary}
        planArchitecture={planArchitecture}
        setPlanArchitecture={setPlanArchitecture}
        currentPlanTaskIndex={currentPlanTaskIndex}
        agentMode={agentMode}
        setAgentMode={setAgentMode}
        currentActions={currentActions}
        handleIntelligentGenerate={handleIntelligentGenerate}
        handleSendMessage={handleSendMessage}
        queueStatus={queueStatus}
        discussionHistory={discussionHistory}
        dreamTeamSettings={dreamTeamSettings}
        activeDiscussion={activeDiscussion}
        handleDreamTeamResponse={handleDreamTeamResponse}
        isDiscussionGenerating={isDiscussionGenerating}
        displayCode={displayCode}
        handleApprovePlan={handleApprovePlan}
        handleRejectPlan={handleRejectPlan}
        handleStartBuild={handleStartBuild}
        handleDownload={handleDownload}
        showFileExplorer={showFileExplorer}
        showDatabasePanel={showDatabasePanel}
        showAIInsights={showAIInsights}
        showSelfTesting={showSelfTesting}
        showSmartModel={showSmartModel}
        showParallelExecution={showParallelExecution}
        showIntelligenceDashboard={showIntelligenceDashboard}
        showImageImport={showImageImport}
        showHomeSettings={showHomeSettings}
        togglePanel={togglePanel}
        setPanel={setPanel}
        selectedFile={selectedFile}
        setSelectedFile={setSelectedFile}
        showCelebration={showCelebration}
        setShowCelebration={setShowCelebration}
        webSearchPermissionPending={webSearchPermissionPending}
        setWebSearchPermissionPending={setWebSearchPermissionPending}
        startDreamTeamDiscussion={startDreamTeamDiscussion}
        toggleTheme={toggleTheme}
        isDarkMode={isDarkMode}
        navigate={navigate}
        setActiveProjectId={setActiveProjectId}
        previewReady={previewReady}
      />
      <SetupWizard
        open={showWizard}
        onOpenChange={setShowWizard}
        onComplete={() => {
          setShowWizard(false);
          localStorage.setItem("onboarding-complete", "true");
        }}
      />
      </>
    );
  }

  return (
    <div className="flex h-screen w-full">
      <ActivityBar
        isFeatureVisible={isFeatureVisible}
        showFileExplorer={showFileExplorer}
        showDatabasePanel={showDatabasePanel}
        showBuildProgress={showBuildProgress}
        showSelfTesting={showSelfTesting}
        showFeatureManifest={showFeatureManifest}
        showProjectDashboard={showProjectDashboard}
        showAIInsights={showAIInsights}
        showIntelligenceDashboard={showIntelligenceDashboard}
        showParallelExecution={showParallelExecution}
        showSmartModel={showSmartModel}
        showImageImport={showImageImport}
        showHooksConfig={showHooksConfig}
        showComponentLibrary={showComponentLibrary}
        showVersionHistory={showVersionHistory}
        showErrorRecovery={showErrorRecovery}
        errorCount={appErrors.length}
        togglePanel={togglePanel}
        setPanel={setPanel}
        setActiveProjectId={setActiveProjectId}
        llmConnected={!!llmConnected}
        testModeConnected={testModeConnected}
        health={health}
        checkConnection={checkConnection}
        isGenerating={isGenerating}
        isPlanning={isPlanning}
      />

      <div className="flex flex-col flex-1 min-w-0">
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
          onOpenShortcuts={() => shortcutsDialog.setOpen(true)}
        />

        <div className="flex-1 overflow-hidden relative">
          <ResizablePanelGroup direction="horizontal">
            <ResizablePanel defaultSize={30} minSize={20} maxSize={45}>
              <DesktopChatPanel
                activeProject={activeProject}
                activeProjectId={activeProjectId}
                lastError={lastError}
                isGenerating={isGenerating}
                isPlanning={isPlanning}
                isBuilding={isBuilding}
                handleRetryFromError={handleRetryFromError}
                checkConnection={checkConnection}
                isFeatureVisible={isFeatureVisible}
                settings={settings}
                orchestratorThinking={orchestratorThinking}
                orchestratorPhase={orchestratorPhase}
                dreamTeamExpanded={dreamTeamExpanded}
                setDreamTeamExpanded={setDreamTeamExpanded}
                generationPhase={generationPhase}
                streamingCode={streamingCode}
                orchestratorTasks={orchestratorTasks}
                planTasks={planTasks}
                setPlanTasks={setPlanTasks}
                handleStartBuildingFromPlan={handleStartBuildingFromPlan}
                setPlanSummary={setPlanSummary}
                setPlanArchitecture={setPlanArchitecture}
                planSummary={planSummary}
                planArchitecture={planArchitecture}
                currentPlanTaskIndex={currentPlanTaskIndex}
                agentMode={agentMode}
                setAgentMode={setAgentMode}
                currentActions={currentActions}
                handleIntelligentGenerate={handleIntelligentGenerate}
                llmConnected={!!llmConnected}
                queueStatus={queueStatus}
                discussionHistory={discussionHistory}
                dreamTeamSettings={dreamTeamSettings}
                setCenterTab={setCenterTab}
                isDiscussionGenerating={isDiscussionGenerating}
                handleSendMessage={handleSendMessage}
                externalPrompt={promptEnhancerInput}
              />
            </ResizablePanel>
            
            <ResizableHandle withHandle />
            
            <ResizablePanel defaultSize={70} minSize={40}>
              <DesktopContentPanel
                centerTab={centerTab}
                setCenterTab={setCenterTab}
                displayCode={displayCode}
                isGenerating={isGenerating}
                isPlanning={isPlanning}
                isBuilding={isBuilding}
                isApproving={isApproving}
                generationPhase={generationPhase}
                activeProject={activeProject}
                activeProjectId={activeProjectId}
                agentMode={agentMode}
                isFeatureVisible={isFeatureVisible}
                activeDiscussion={activeDiscussion}
                llmConnected={llmConnected}
                checkConnection={checkConnection}
                settings={settings}
                dreamTeamSettings={dreamTeamSettings}
                discussionHistory={discussionHistory}
                isDiscussionGenerating={isDiscussionGenerating}
                handleIntelligentGenerate={handleIntelligentGenerate}
                handleApprovePlan={handleApprovePlan}
                handleRejectPlan={handleRejectPlan}
                handleStartBuild={handleStartBuild}
                handleDownload={handleDownload}
                handleSendMessage={handleSendMessage}
                handleDreamTeamResponse={handleDreamTeamResponse}
                setStreamingCode={setStreamingCode}
                streamingCode={streamingCode}
                livePreviewEnabled={livePreviewEnabled}
                onToggleLivePreview={setLivePreviewEnabled}
              />
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      </div>

      <SuccessCelebration show={showCelebration} onComplete={() => setShowCelebration(false)} />
      
      <WebSearchDialog
        webSearchPermissionPending={webSearchPermissionPending}
        setWebSearchPermissionPending={setWebSearchPermissionPending}
        settings={settings}
        setSettings={setSettings}
        handleSendMessage={handleSendMessage}
        toast={toast}
      />
      <KeyboardShortcutsDialog
        open={shortcutsDialog.open}
        onOpenChange={shortcutsDialog.setOpen}
      />
      <CommandPalette
        onNewProject={() => createProject()}
        onDownload={activeProject ? handleDownload : undefined}
        onOpenSettings={() => {}}
        onOpenDreamTeam={() => {}}
        onRefreshConnection={checkConnection}
        onToggleTheme={toggleTheme}
        onConsultTeam={dreamTeamSettings.enabled && activeProject ? () => startDreamTeamDiscussion(activeProject.name, "General consultation") : undefined}
        hasActiveProject={!!activeProject}
        isGenerating={isGenerating || isPlanning}
        isDarkMode={isDarkMode}
      />
      <SidePanels
        showFileExplorer={showFileExplorer}
        showDatabasePanel={showDatabasePanel}
        showAIInsights={showAIInsights}
        showSelfTesting={showSelfTesting}
        showSmartModel={showSmartModel}
        showParallelExecution={showParallelExecution}
        showIntelligenceDashboard={showIntelligenceDashboard}
        showImageImport={showImageImport}
        showHooksConfig={showHooksConfig}
        showComponentLibrary={showComponentLibrary}
        showVersionHistory={showVersionHistory}
        showErrorRecovery={showErrorRecovery}
        showShareDialog={showShareDialog}
        setPanel={setPanel}
        activeProjectId={activeProjectId}
        activeProject={activeProject}
        projects={projects as any}
        settings={settings}
        selectedFile={selectedFile}
        setSelectedFile={setSelectedFile}
        isGenerating={isGenerating}
        isPlanning={isPlanning}
        streamingCode={streamingCode}
        dreamTeamSettings={dreamTeamSettings}
        startDreamTeamDiscussion={startDreamTeamDiscussion}
        toast={toast}
        errors={appErrors}
        onFixError={handleFixError}
        onDismissError={handleDismissError}
        onDismissAllErrors={handleDismissAllErrors}
        isFixingError={isFixingError}
        onRestoreVersion={handleRestoreVersion}
        onUseComponentInPrompt={handleUseComponentInPrompt}
      />

      <GuidedPromptEnhancer
        currentPrompt={promptEnhancerInput}
        onEnhancePrompt={(enhanced) => {
          setPromptEnhancerInput(enhanced);
          setPanel('showPromptEnhancer', false);
        }}
        onSelectTemplate={(template) => {
          handleIntelligentGenerate(template);
          setPanel('showPromptEnhancer', false);
        }}
        isVisible={showPromptEnhancer}
        onClose={() => setPanel('showPromptEnhancer', false)}
      />
      <SetupWizard
        open={showWizard}
        onOpenChange={setShowWizard}
        onComplete={() => {
          setShowWizard(false);
          localStorage.setItem("onboarding-complete", "true");
        }}
      />
    </div>
  );
}
