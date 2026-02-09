import { useState, useCallback, useEffect, useMemo, memo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { PreviewPanel } from "@/components/preview-panel";
import { GenerationWizard } from "@/components/generation-wizard";
import { SuccessCelebration } from "@/components/success-celebration";
import { PlanReviewPanel } from "@/components/plan-review-panel";
import { DreamTeamFullPanel } from "@/components/dream-team-full-panel";
import { CommandPalette } from "@/components/command-palette";
import { PlanModeInfo, DiscussModeInfo, type AgentMode } from "@/components/plan-build-mode-toggle";
import { type PlanTask } from "@/components/plan-mode-task-list";
import { HomeHeader } from "@/components/home-header";
import { KeyboardShortcutsDialog, useKeyboardShortcutsDialog } from "@/components/keyboard-shortcuts-dialog";
import { HomePanelsProvider, useHomePanels } from "@/contexts/home-panels-context";
import { GenerationProvider, useGeneration } from "@/contexts/generation-context";
import { ExperienceLevelProvider, useExperienceLevel } from "@/contexts/experience-level-context";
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
import { queryClient, apiRequest } from "@/lib/queryClient";
import { trackEvent } from "@/lib/analytics";
import { classifyRequest, shouldUsePlanner, getIntentDescription } from "@/lib/request-classifier";
import { Terminal, Loader2, Users } from "lucide-react";
import { HomeScreen } from "@/components/home-screen";
import { FeatureManifestPanel } from "@/components/feature-manifest-panel";
import { BuildProgressPanel } from "@/components/build-progress-panel";
import { ProjectDashboardPanel } from "@/components/project-dashboard-panel";
import { HooksConfigDialog } from "@/components/hooks-config-dialog";
import { useGenerationOrchestrator, generateProjectName } from "@/hooks/use-generation-orchestrator";
import { useLocation } from "wouter";
import JSZip from "jszip";
import type { Project, LLMSettings, DataModel, DualModelSettings as DualModelSettingsType, DreamTeamSettings as DreamTeamSettingsType, DreamTeamDiscussion, GeneratedFile } from "@shared/schema";
import { defaultDreamTeamPersonas } from "@shared/schema";
import type { Attachment } from "@/hooks/use-file-attachments";
import { getErrorMessage } from "@/lib/errors";
import { ActivityBar } from "@/components/home/activity-bar";
import { HomeSettingsDialog } from "@/components/home/home-settings-dialog";
import { WebSearchDialog } from "@/components/home/web-search-dialog";
import { SidePanels } from "@/components/home/side-panels";
import { DesktopChatPanel } from "@/components/home/desktop-chat-panel";

const MemoizedPreviewPanel = memo(PreviewPanel);


export default function Home() {
  return (
    <ExperienceLevelProvider>
      <GenerationProvider>
        <HomePanelsProvider>
          <HomeInner />
        </HomePanelsProvider>
      </GenerationProvider>
    </ExperienceLevelProvider>
  );
}

function HomeInner() {
  const { toast } = useToast();
  const { isDarkMode, toggleTheme } = useTheme();
  const { isFeatureVisible } = useExperienceLevel();
  const [, navigate] = useLocation();
  const isMobile = useIsMobile();
  const shortcutsDialog = useKeyboardShortcutsDialog();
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
    togglePanel, setPanel,
  } = useHomePanels();
  const [centerTab, setCenterTab] = useState<"preview" | "console" | "team">("preview");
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
  
  // Test Mode state (Replit AI Integration)
  const [testModeActive, setTestModeActive] = useState(false);
  const [testModeConnected, setTestModeConnected] = useState(false);
  
  // Plan & Build mode state (Replit-style)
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
        "data-testid": "toast-session-restored",
      } as any);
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
      temperature: 0.2,  // Optimized for M4 Pro - lower for structured planning
    },
    builder: {
      endpoint: "http://localhost:1234/v1",
      model: "",
      temperature: 0.4,  // Optimized for M4 Pro - balanced for code generation
    },
  });

  const [dreamTeamSettings, setDreamTeamSettings] = useState<DreamTeamSettingsType>({
    enabled: true,
    pauseOnMajorDecisions: false, // Disabled by default - Dream Team works autonomously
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

  // Clear quick undo when project changes
  useEffect(() => {
    setPanel('showQuickUndo', false);
  }, [activeProjectId]);

  // Fetch test mode status
  useEffect(() => {
    const fetchTestMode = async () => {
      try {
        const res = await fetch("/api/llm/test-mode/status");
        if (res.ok) {
          const data = await res.json();
          setTestModeActive(data.active);
          setTestModeConnected(data.connected);
        }
      } catch {
        // Silently fail
      }
    };
    fetchTestMode();
    // Poll every 30 seconds to keep status updated
    const interval = setInterval(fetchTestMode, 30000);
    return () => clearInterval(interval);
  }, []);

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

  // Keyboard shortcuts (Cmd on Mac, Ctrl on Windows/Linux)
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


  // Plan mode handler - generates a task list without building (uses SSE streaming)
  const handlePlanModeGenerate = useCallback(async (content: string) => {
    let projectId = activeProjectId;

    if (!projectId) {
      const projectName = generateProjectName(content);
      const res = await apiRequest("POST", "/api/projects", {
        name: projectName,
        messages: [],
      });
      const newProject = await res.json();
      await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      projectId = newProject.id;
      setActiveProjectId(projectId);
    }

    setIsPlanning(true);
    setStreamingPlan("");
    setPlanTasks([]);
    setPlanSummary("");
    setPlanArchitecture("");
    setGenerationPhase("Creating plan...");

    try {
      const response = await fetch(`/api/projects/${projectId}/plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: content,
          settings,
        }),
      });

      if (!response.ok && !response.headers.get("content-type")?.includes("text/event-stream")) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Server error: ${response.status}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error("No response body");
      }

      let buffer = "";
      let planChunks = "";
      let finalTasks: PlanTask[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              
              if (data.type === "chunk") {
                planChunks += data.content;
                setStreamingPlan(planChunks);
              } else if (data.type === "plan") {
                const plan = data.plan;
                
                if (plan.steps && Array.isArray(plan.steps)) {
                  finalTasks = plan.steps.map((step: any) => ({
                    id: step.id || `task-${step.id}`,
                    title: step.title || step.description || `Step ${step.id}`,
                    description: step.description,
                    fileTarget: step.fileTarget,
                    type: step.type || "build",
                    selected: true,
                  }));
                  setPlanTasks(finalTasks);
                }

                if (plan.summary) {
                  setPlanSummary(plan.summary);
                }

                if (plan.architecture) {
                  setPlanArchitecture(plan.architecture);
                }
              } else if (data.type === "error") {
                throw new Error(data.error);
              } else if (data.type === "done") {
                setGenerationPhase(null);
              }
            } catch (parseError) {
              // Continue on JSON parse errors for individual chunks
            }
          }
        }
      }

      setIsPlanning(false);
      setGenerationPhase(null);

      if (finalTasks.length > 0) {
        toast({
          title: "Plan Ready",
          description: "Auto-starting build with all tasks...",
        });
        handleStartBuildingFromPlan(finalTasks, projectId || undefined);
      }
    } catch (error: unknown) {
      toast({
        title: "Planning Error",
        description: getErrorMessage(error) || "Failed to generate plan",
        variant: "destructive",
      });
    } finally {
      setIsPlanning(false);
      setGenerationPhase(null);
    }
  }, [activeProjectId, settings, toast, handleStartBuildingFromPlan]);

  // Intelligent routing handler - automatically routes to plan or build based on request analysis
  const handleIntelligentGenerate = useCallback(
    async (content: string, dataModel?: DataModel, attachments?: Attachment[], templateTemperature?: number) => {
      if (agentMode === "plan") {
        return handlePlanModeGenerate(content);
      }

      if (agentMode === "discuss") {
        return handleSendMessage(content, dataModel, attachments, templateTemperature);
      }
      
      if (!autoRouting) {
        // Use standard generation when auto-routing is off
        return handleSendMessage(content, dataModel, attachments, templateTemperature);
      }

      // Classify the request to determine intent
      const classification = classifyRequest(content);
      setDetectedIntent(classification.intent);
      
      const hasExistingCode = !!(activeProject?.generatedCode || streamingCode);
      const usePlanner = shouldUsePlanner(content, hasExistingCode);

      // Trigger Dream Team consultation for major decisions if enabled
      if (dreamTeamSettings.enabled && dreamTeamSettings.pauseOnMajorDecisions && usePlanner) {
        // Store the pending generation for later continuation
        setPendingGeneration({
          content,
          dataModel,
          usePlanner: true,
        });
        
        // Start the discussion and return early - generation will continue after user responds
        await startDreamTeamDiscussion(
          `New App Request: ${content.slice(0, 100)}${content.length > 100 ? "..." : ""}`,
          `User wants to build: "${content}". This is a new project request that will trigger the planner. The team should discuss the approach before proceeding.`
        );
        
        toast({
          title: "Dream Team Consultation",
          description: "Your expert advisors are reviewing the approach. Generation will continue after you respond.",
        });
        
        return; // Pause here - handleDreamTeamResponse will resume generation
      }

      // Show what model is being used
      toast({
        title: `${getIntentDescription(classification.intent)}`,
        description: `Detected ${classification.intent} intent (${Math.round(classification.confidence * 100)}% confidence)`,
      });

      // Use full builder settings (endpoint, model, temperature) from dual model settings when in Smart Mode
      const builderSettings: LLMSettings = {
        ...settings,
        ...dualModelSettings.builder,
      };

      if (usePlanner) {
        // Route to planner model for planning/reasoning requests
        await handleCreatePlan(content, dataModel);
      } else if (classification.intent === "refine" && hasExistingCode) {
        // Use builder settings for refinements
        await handleSendMessage(content, dataModel, attachments, undefined, builderSettings);
      } else {
        // Use builder model directly for direct build requests
        await handleSendMessage(content, dataModel, attachments, undefined, builderSettings);
      }
    },
    [agentMode, autoRouting, activeProject, streamingCode, handleSendMessage, handleCreatePlan, toast, dualModelSettings.builder, dreamTeamSettings, startDreamTeamDiscussion, setPendingGeneration]
  );

  const handleDownload = useCallback(async () => {
    const projectName = (activeProject?.name || "my-app").replace(/[^a-z0-9]/gi, "-").toLowerCase();

    // If we have generated files, download as ZIP
    if (activeProject?.generatedFiles && activeProject.generatedFiles.length > 0) {
      const zip = new JSZip();
      
      for (const file of activeProject.generatedFiles) {
        zip.file(file.path, file.content);
      }
      
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${projectName}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      // Track ZIP download
      trackEvent("code_downloaded", activeProject.id, {
        type: "zip",
        fileCount: activeProject.generatedFiles.length,
      });

      toast({
        title: "Project Downloaded!",
        description: "Extract the ZIP and follow the README to run your app.",
      });
      return;
    }

    // Otherwise, download as single HTML file
    const codeToDownload = activeProject?.generatedCode || streamingCode;
    if (!codeToDownload) return;

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${activeProject?.name || "My App"}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://unpkg.com/react@18/umd/react.development.js"></script>
  <script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 16px; }
    * { box-sizing: border-box; }
  </style>
</head>
<body>
  <div id="root"></div>
  <script type="text/babel">
    ${codeToDownload}
  </script>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${projectName}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    // Track HTML download
    if (activeProject?.id) {
      trackEvent("code_downloaded", activeProject.id, {
        type: "html",
        codeLength: codeToDownload.length,
      });
    }

    toast({
      title: "Downloaded!",
      description: "Open the HTML file in any browser to run your app.",
    });
  }, [activeProject, streamingCode, toast]);

  const displayCode = isGenerating ? streamingCode : (activeProject?.generatedCode || "");

  const handleRetryFromError = useCallback((prompt?: string) => {
    if (prompt) {
      handleIntelligentGenerate(prompt);
    } else if (lastError?.prompt) {
      handleIntelligentGenerate(lastError.prompt);
    }
    setLastError(null);
  }, [handleIntelligentGenerate, lastError]);

  if (!activeProjectId) {
    return (
      <>
        <HomeScreen
          projects={projects}
          onCreateProject={() => createProject()}
          onSelectProject={(id) => setActiveProjectId(id)}
          onGenerate={(prompt, mode) => {
            if (mode === "design") {
              setAgentMode("plan");
            }
            createProject();
            setTimeout(() => {
              handleIntelligentGenerate(prompt);
            }, 200);
          }}
          isGenerating={isGenerating || isPlanning}
          isConnected={llmConnected || testModeConnected}
          testModeActive={testModeActive}
          testModeConnected={testModeConnected}
          onOpenSettings={() => setPanel('showHomeSettings', true)}
          onNavigateAnalytics={() => navigate("/analytics")}
        />
        <CommandPalette
          onNewProject={() => createProject()}
          onDownload={undefined}
          onOpenSettings={() => setPanel('showHomeSettings', true)}
          onOpenDreamTeam={() => {}}
          onRefreshConnection={checkConnection}
          onToggleTheme={toggleTheme}
          onConsultTeam={undefined}
          hasActiveProject={false}
          isGenerating={isGenerating || isPlanning}
          isDarkMode={isDarkMode}
        />
        <HomeSettingsDialog
          open={showHomeSettings}
          onOpenChange={(v) => setPanel('showHomeSettings', v)}
          settings={settings}
          setSettings={setSettings}
          checkConnection={checkConnection}
          toast={toast}
        />
        <HooksConfigDialog
          open={showHooksConfig}
          onOpenChange={(v) => setPanel('showHooksConfig', v)}
          projectId={activeProjectId}
        />
        <FeatureManifestPanel
          open={showFeatureManifest}
          onOpenChange={(v) => setPanel('showFeatureManifest', v)}
          projectId={activeProjectId}
        />
        <BuildProgressPanel
          open={showBuildProgress}
          onOpenChange={(v) => setPanel('showBuildProgress', v)}
          projectId={activeProjectId}
        />
        <ProjectDashboardPanel
          open={showProjectDashboard}
          onOpenChange={(v) => setPanel('showProjectDashboard', v)}
          projectId={activeProjectId}
        />
      </>
    );
  }

  if (isMobile) {
    return (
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
        togglePanel={togglePanel}
        setPanel={setPanel}
        setActiveProjectId={setActiveProjectId}
        llmConnected={llmConnected}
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
                llmConnected={llmConnected}
                queueStatus={queueStatus}
                discussionHistory={discussionHistory}
                dreamTeamSettings={dreamTeamSettings}
                setCenterTab={setCenterTab}
                isDiscussionGenerating={isDiscussionGenerating}
                handleSendMessage={handleSendMessage}
              />
            </ResizablePanel>
            
            <ResizableHandle withHandle />
            
            <ResizablePanel defaultSize={70} minSize={40}>
              <div className="flex flex-col h-full">
                <div className="flex items-center gap-1.5 px-3 h-10 min-h-[40px] border-b bg-muted/20 shrink-0">
                  <button
                    onClick={() => setCenterTab("preview")}
                    className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                      centerTab === "preview" 
                        ? "bg-background text-foreground shadow-sm" 
                        : "text-muted-foreground hover-elevate"
                    }`}
                    data-testid="button-tab-preview"
                  >
                    <span className={`w-2 h-2 rounded-full ${displayCode || isGenerating ? 'bg-emerald-500' : 'bg-muted-foreground/40'}`} />
                    Preview
                  </button>
                  {isFeatureVisible("dream-team") && (
                    <button
                      onClick={() => setCenterTab("team")}
                      className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                        centerTab === "team" 
                          ? "bg-background text-foreground shadow-sm" 
                          : "text-muted-foreground hover-elevate"
                      }`}
                      data-testid="button-tab-team"
                    >
                      <div className="relative">
                        <Users className="h-3 w-3" />
                        {activeDiscussion && (
                          <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" />
                        )}
                      </div>
                      Team
                    </button>
                  )}
                  <button
                    onClick={() => setCenterTab("console")}
                    className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                      centerTab === "console" 
                        ? "bg-background text-foreground shadow-sm" 
                        : "text-muted-foreground hover-elevate"
                    }`}
                    data-testid="button-tab-console"
                  >
                    <Terminal className="h-3 w-3" />
                    Console
                  </button>
                </div>
                
                <div className="flex-1 overflow-hidden">
                  {!displayCode && !isGenerating && !isPlanning && (!activeProject?.messages || activeProject.messages.length === 0) && !activeProject?.plan && (!activeProject?.generatedFiles || activeProject.generatedFiles.length === 0) ? (
                    <div className="h-full flex flex-col">
                      {agentMode === "plan" && (
                        <div className="p-4 mx-auto max-w-2xl w-full">
                          <PlanModeInfo />
                        </div>
                      )}
                      {agentMode === "discuss" && (
                        <div className="p-4 mx-auto max-w-2xl w-full">
                          <DiscussModeInfo />
                        </div>
                      )}
                      <GenerationWizard
                        onGenerate={handleIntelligentGenerate}
                        isGenerating={isGenerating || isPlanning}
                        llmConnected={llmConnected}
                        onCheckConnection={checkConnection}
                        settings={settings}
                        planBuildMode={agentMode === "build"}
                      />
                    </div>
                  ) : activeProject?.plan && !displayCode && !isBuilding ? (
                    <div className="h-full max-w-3xl mx-auto">
                      <PlanReviewPanel
                        plan={activeProject.plan}
                        onApprove={handleApprovePlan}
                        onReject={handleRejectPlan}
                        onBuild={handleStartBuild}
                        isApproving={isApproving}
                        isBuilding={isBuilding}
                      />
                    </div>
                  ) : !displayCode && isGenerating ? (
                    <div className="flex flex-col items-center justify-center h-full">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mb-4" />
                      <p className="text-sm font-medium text-foreground" data-testid="text-app-starting">Your app is starting</p>
                      {generationPhase && (
                        <p className="text-xs text-muted-foreground mt-2">{generationPhase}</p>
                      )}
                    </div>
                  ) : centerTab === "preview" ? (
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
                  ) : centerTab === "team" ? (
                    <DreamTeamFullPanel
                      settings={dreamTeamSettings}
                      activeDiscussion={activeDiscussion}
                      discussionHistory={discussionHistory}
                      onUserResponse={handleDreamTeamResponse}
                      isGenerating={isDiscussionGenerating}
                    />
                  ) : (
                    <div className="flex flex-col h-full bg-card">
                      <div className="flex items-center gap-2 px-3 py-2 border-b bg-muted/30">
                        <Terminal className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">Console Output</span>
                      </div>
                      <div className="flex-1 flex items-center justify-center p-4">
                        <div className="text-center">
                          <Terminal className="h-8 w-8 text-muted-foreground/50 mx-auto mb-2" />
                          <p className="text-sm text-muted-foreground">No console output yet</p>
                          <p className="text-xs text-muted-foreground/70 mt-1">Console logs will appear here during generation</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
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
        setPanel={setPanel}
        activeProjectId={activeProjectId}
        activeProject={activeProject}
        settings={settings}
        selectedFile={selectedFile}
        setSelectedFile={setSelectedFile}
        isGenerating={isGenerating}
        isPlanning={isPlanning}
        streamingCode={streamingCode}
        dreamTeamSettings={dreamTeamSettings}
        startDreamTeamDiscussion={startDreamTeamDiscussion}
        toast={toast}
      />
    </div>
  );
}
