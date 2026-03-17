import { useState, useCallback, useRef } from "react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { trackEvent } from "@/lib/analytics";
import { useToast } from "@/hooks/use-toast";
import { useGeneration } from "@/contexts/generation-context";
import { useHomePanels } from "@/contexts/home-panels-context";
import { processOrchestratorStream, processProductionStream, processChatStream } from "@/hooks/use-sse-generation-handlers";
import { usePlanActions } from "@/hooks/use-plan-actions";
import type { Action } from "@/components/action-group-row";
import type { MobileTab } from "@/components/mobile-tab-bar";
import type { TaskItem } from "@/components/task-progress-panel";
import type { RequestIntent } from "@/lib/request-classifier";
import type {
  LLMSettings,
  DataModel,
  DualModelSettings as DualModelSettingsType,
  DreamTeamSettings as DreamTeamSettingsType,
  DreamTeamDiscussion,
} from "@shared/schema";
import type { Attachment } from "@/hooks/use-file-attachments";
import { getErrorMessage } from "@/lib/errors";
import type { AgentMode } from "@/components/plan-build-mode-toggle";

export function updateOrAddAction(prev: Action[], newAction: Omit<Action, "id"> & { id?: string }): Action[] {
  const actionId = newAction.id || crypto.randomUUID();

  if (newAction.type === "generate" || newAction.type === "thinking") {
    const updated = prev.map(a =>
      a.status === "running" ? { ...a, status: "completed" as const } : a
    );
    return [...updated, { ...newAction, id: actionId } as Action];
  }

  return [...prev, { ...newAction, id: actionId } as Action];
}

export function generateProjectName(prompt: string): string {
  const MAX_NAME_LENGTH = 35;
  const cleaned = prompt.trim();

  const patterns = [
    { regex: /(?:build|create|make|design|develop)\s+(?:a\s+|an\s+)?(.+?)(?:\s+app|\s+application|\s+website|\s+tool|\s+for\s+me)?$/i, group: 1 },
    { regex: /^(.+?)(?:\s+app|\s+application|\s+website|\s+tool)$/i, group: 1 },
    { regex: /^(?:a\s+|an\s+)(.+)$/i, group: 1 },
    { regex: /(?:i\s+want|i\s+need|give\s+me|can\s+you\s+make)\s+(?:a\s+|an\s+)?(.+?)(?:\s+app|\s+please)?$/i, group: 1 },
  ];

  const titleCase = (s: string) =>
    s.split(/\s+/)
      .filter(w => w.length > 0)
      .slice(0, 5)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(" ");

  const truncate = (name: string) => {
    if (name.length <= MAX_NAME_LENGTH) return name;
    const truncated = name.slice(0, MAX_NAME_LENGTH).replace(/\s+\S*$/, '');
    return truncated || name.slice(0, MAX_NAME_LENGTH);
  };

  for (const { regex, group } of patterns) {
    const match = cleaned.match(regex);
    if (match && match[group]) {
      const name = match[group].trim().replace(/[.,!?]+$/, '').trim();
      if (name.length > 0) {
        return truncate(titleCase(name));
      }
    }
  }

  const words = cleaned.split(/\s+/);
  const raw = titleCase(words.slice(0, 4).join(" ")).replace(/[.,!?]+$/, '');
  return truncate(raw);
}

interface PlanBuildSetters {
  setOrchestratorPhase: (v: string | null) => void;
  setOrchestratorThinking: (v: { model: string; content: string } | null) => void;
  setOrchestratorTasks: (v: { tasks: TaskItem[]; completedCount: number; totalCount: number }) => void;
  setIsPlanning: (v: boolean) => void;
  setIsBuilding: (v: boolean) => void;
  setIsApproving: (v: boolean) => void;
  setStreamingPlan: React.Dispatch<React.SetStateAction<string>>;
  setDetectedIntent: (v: RequestIntent | null) => void;
  setAgentMode: (v: AgentMode) => void;
  setCurrentPlanTaskIndex: (v: number) => void;
  setPlanTasks: (v: any[]) => void;
}

export interface UseGenerationOrchestratorOptions {
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
  settings: LLMSettings;
  projects: Array<{ id: string; name: string }>;
  dualModelSettings: DualModelSettingsType;
  dreamTeamSettings: DreamTeamSettingsType;
  activeDiscussion: DreamTeamDiscussion | null;
  setActiveDiscussion: (d: DreamTeamDiscussion | null) => void;
  discussionHistory: DreamTeamDiscussion[];
  setDiscussionHistory: React.Dispatch<React.SetStateAction<DreamTeamDiscussion[]>>;
  pendingGeneration: { content: string; dataModel?: DataModel; usePlanner: boolean } | null;
  setPendingGeneration: (p: any) => void;
  isMobile: boolean;
  setPreviewReady: (v: boolean) => void;
  handleMobileTabChange: (tab: MobileTab) => void;
  setCenterTab: (tab: "preview" | "console" | "team") => void;
  planBuild: PlanBuildSetters;
}

export function useGenerationOrchestrator(options: UseGenerationOrchestratorOptions) {
  const {
    activeProjectId,
    setActiveProjectId,
    settings,
    projects,
    dualModelSettings,
    dreamTeamSettings,
    activeDiscussion,
    setActiveDiscussion,
    setDiscussionHistory,
    pendingGeneration,
    setPendingGeneration,
    isMobile,
    setPreviewReady,
    handleMobileTabChange,
    setCenterTab,
    planBuild,
  } = options;

  const {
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
  } = planBuild;

  const { toast } = useToast();
  const {
    isGenerating, setIsGenerating,
    setGenerationPhase,
    setStreamingCode,
    setShowCelebration,
    setLastError,
  } = useGeneration();
  const { setPanel } = useHomePanels();

  const [currentActions, setCurrentActions] = useState<Action[]>([]);
  const generationRequestRef = useRef<string | null>(null);
  const [webSearchPermissionPending, setWebSearchPermissionPending] = useState<{
    message: string;
    needsApiKey: boolean;
    pendingContent?: string;
  } | null>(null);
  const [isDiscussionGenerating, setIsDiscussionGenerating] = useState(false);
  const [targetedPatch, setTargetedPatch] = useState<import("@/hooks/use-sse-generation-handlers").TargetedPatchData | null>(null);
  const [parallelDAGState, setParallelDAGState] = useState<import("@/components/parallel/types").ParallelDAGState | null>(null);

  const sseHandlerDeps = {
    settings,
    isMobile,
    setOrchestratorPhase,
    setOrchestratorThinking,
    setOrchestratorTasks,
    setGenerationPhase,
    setStreamingCode,
    setShowCelebration,
    setCurrentActions,
    setPanel,
    setPreviewReady,
    handleMobileTabChange,
    toast,
    setTargetedPatch,
    setParallelDAGState,
  };

  const startDreamTeamDiscussion = useCallback(async (topic: string, context: string) => {
    if (!dreamTeamSettings.enabled) return;

    const enabledPersonas = dreamTeamSettings.personas.filter(p => p.enabled);
    if (enabledPersonas.length === 0) return;

    setIsDiscussionGenerating(true);
    try {
      const response = await fetch("/api/dream-team/discuss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          context,
          personas: enabledPersonas.map(p => ({
            id: p.id,
            name: p.name,
            title: p.title,
            focus: p.focus,
            personality: p.personality,
          })),
          discussionDepth: dreamTeamSettings.discussionDepth,
          endpoint: settings.endpoint,
          temperature: 0.7,
        }),
      });

      if (response.ok) {
        const discussion = await response.json();
        setActiveDiscussion(discussion);
        if (isMobile) {
          handleMobileTabChange("team");
        } else {
          setCenterTab("team");
        }
      }
    } catch (error) {
      console.error("Dream Team discussion error:", error);
    } finally {
      setIsDiscussionGenerating(false);
    }
  }, [dreamTeamSettings, settings.endpoint, isMobile, handleMobileTabChange, setCenterTab, setActiveDiscussion]);

  const handleOrchestratorGeneration = useCallback(
    async (projectId: string, content: string) => {
      return processOrchestratorStream(projectId, content, sseHandlerDeps);
    },
    [settings, toast, isMobile, setPreviewReady, handleMobileTabChange, setPanel, setGenerationPhase, setStreamingCode, setShowCelebration, setOrchestratorPhase, setOrchestratorThinking, setOrchestratorTasks]
  );

  const handleProductionGeneration = useCallback(
    async (projectId: string, content: string) => {
      return processProductionStream(projectId, content, sseHandlerDeps);
    },
    [settings, toast, isMobile, setPreviewReady, handleMobileTabChange, setPanel, setGenerationPhase, setShowCelebration, setOrchestratorPhase, setOrchestratorThinking]
  );

  const handleSendMessage = useCallback(
    async (content: string, dataModel?: DataModel, attachments?: Attachment[], templateTemperature?: number, overrideSettings?: LLMSettings, skipDedup?: boolean, projectIdOverride?: string) => {
      if (!skipDedup) {
        if (generationRequestRef.current !== null || isGenerating) {
          return;
        }
      }

      const requestId = Date.now().toString();
      generationRequestRef.current = requestId;
      setLastError(null);
      setPanel('showQuickUndo', false);

      let projectId = projectIdOverride || activeProjectId;
      const projectName = generateProjectName(content);

      if (!projectId) {
        const response = await apiRequest("POST", "/api/projects", {
          name: projectName,
          messages: [],
        });
        const newProject = await response.json();
        await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
        projectId = newProject.id;
        setActiveProjectId(projectId);
      } else {
        const currentProject = projects.find(p => p.id === projectId);
        if (currentProject?.name === "New Project") {
          await apiRequest("PATCH", `/api/projects/${projectId}/name`, { name: projectName });
          await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
        }
      }

      setIsGenerating(true);
      setStreamingCode("");
      setGenerationPhase("Analyzing request...");
      setParallelDAGState(null);
      setCurrentActions([{ id: crypto.randomUUID(), type: "thinking", label: "Analyzing request", status: "running" }]);
      setOrchestratorTasks({ tasks: [], completedCount: 0, totalCount: 0 });

      trackEvent("generation_started", projectId || undefined, {
        promptLength: content.length,
        hasDataModel: !!dataModel,
        isFullStack: dataModel?.enableDatabase && dataModel?.entities.length > 0,
      });

      try {
        if (dataModel && dataModel.enableDatabase && dataModel.entities.length > 0) {
          setGenerationPhase("Building full-stack application...");

          await apiRequest("POST", `/api/projects/${projectId}/chat`, {
            content,
            settings,
          }).catch((err) => {
            console.warn("[generation] Chat message send failed (non-blocking)", getErrorMessage(err));
          });

          setGenerationPhase("Generating database schema...");

          const response = await apiRequest("POST", `/api/projects/${projectId}/generate-fullstack`, {
            projectName,
            dataModel,
            prompt: content,
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || "Failed to generate project");
          }

          await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });

          trackEvent("generation_completed", projectId || undefined, {
            type: "fullstack",
            entityCount: dataModel.entities.length,
          });

          setShowCelebration(true);
          setPanel('showQuickUndo', true);
          if (isMobile) {
            setPreviewReady(true);
            handleMobileTabChange("preview");
          }
          toast({
            title: "Full-Stack Project Generated!",
            description: "Check the Files tab to view and download your project.",
          });
        } else {
          if (settings.productionMode && settings.useDualModels && settings.plannerModel && settings.builderModel && projectId) {
            setGenerationPhase("Production Mode initializing...");
            try {
              await handleProductionGeneration(projectId, content);
            } finally {
              setIsGenerating(false);
              setGenerationPhase(null);
              setCurrentActions([]);
              setParallelDAGState(null);
              setOrchestratorPhase(null);
              setOrchestratorThinking(null);
              generationRequestRef.current = null;
            }
            return;
          }

          if (settings.useDualModels && settings.plannerModel && settings.builderModel && projectId) {
            setGenerationPhase("AI Dream Team initializing...");
            try {
              await handleOrchestratorGeneration(projectId, content);
            } finally {
              setIsGenerating(false);
              setGenerationPhase(null);
              setCurrentActions([]);
              setParallelDAGState(null);
              setOrchestratorPhase(null);
              setOrchestratorThinking(null);
              generationRequestRef.current = null;
            }
            return;
          }

          setGenerationPhase("Generating code...");

          const baseSettings = overrideSettings || settings;
          const effectiveSettings = {
            ...baseSettings,
            temperature: templateTemperature ?? baseSettings.temperature,
          };
          let storedBuildMode = localStorage.getItem("localforge-build-mode") || undefined;
          if (storedBuildMode === "fast") storedBuildMode = "quick-fix";
          if (storedBuildMode === "full") storedBuildMode = "build";
          if (storedBuildMode && !["quick-fix", "build", "deep-build"].includes(storedBuildMode)) storedBuildMode = undefined;
          const chatBody: Record<string, unknown> = { content, settings: effectiveSettings };
          if (storedBuildMode) chatBody.buildMode = storedBuildMode;
          const response = await fetch(`/api/projects/${projectId}/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(chatBody),
          });

          if (!response.ok && !response.headers.get("content-type")?.includes("text/event-stream")) {
            const errorData = await response.json();
            throw new Error(errorData.error || `Server error: ${response.status}`);
          }

          await processChatStream(response, projectId!, content, {
            ...sseHandlerDeps,
            setWebSearchPermissionPending,
          });
        }
      } catch (error: unknown) {
        const errorMessage = getErrorMessage(error) || "Failed to generate app";
        setLastError({ message: errorMessage, prompt: content });
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        });
        trackEvent("generation_failed", projectId || undefined, {
          error: errorMessage,
        });
      } finally {
        setIsGenerating(false);
        setGenerationPhase(null);
        setCurrentActions([]);
        setParallelDAGState(null);
        setStreamingCode("");
        generationRequestRef.current = null;
      }
    },
    [activeProjectId, settings, toast, projects, isGenerating, handleProductionGeneration, handleOrchestratorGeneration, setActiveProjectId, setIsGenerating, setStreamingCode, setGenerationPhase, setLastError, setShowCelebration, setPanel, setOrchestratorTasks, setOrchestratorPhase, setOrchestratorThinking, isMobile, setPreviewReady, handleMobileTabChange]
  );

  const {
    handleCreatePlan,
    handleApprovePlan,
    handleRejectPlan,
    handleStartBuild,
    handleStartBuildingFromPlan,
  } = usePlanActions({
    activeProjectId,
    setActiveProjectId,
    dualModelSettings,
    isMobile,
    setPreviewReady,
    handleMobileTabChange,
    setOrchestratorPhase,
    setOrchestratorThinking,
    setIsPlanning,
    setIsBuilding,
    setIsApproving,
    setStreamingPlan,
    setDetectedIntent,
    setAgentMode,
    setCurrentPlanTaskIndex,
    setPlanTasks,
    setCurrentActions,
    generationRequestRef,
    handleSendMessage,
  });

  const handleDreamTeamResponse = useCallback(async (response: string) => {
    if (!activeDiscussion) return;

    const resolvedDiscussion = { ...activeDiscussion, status: "resolved" as const };
    setDiscussionHistory(prev => [resolvedDiscussion, ...prev].slice(0, 50));
    setActiveDiscussion(null);

    if (pendingGeneration && (response === "proceed" || response.toLowerCase().includes("proceed"))) {
      const { content, dataModel, usePlanner } = pendingGeneration;
      setPendingGeneration(null);

      const builderSettings: LLMSettings = {
        ...settings,
        ...dualModelSettings.builder,
      };

      if (usePlanner) {
        await handleCreatePlan(content, dataModel);
      } else {
        await handleSendMessage(content, dataModel, undefined, undefined, builderSettings);
      }
    } else if (pendingGeneration) {
      setPendingGeneration(null);
      toast({
        title: "Generation paused",
        description: "You can modify your request and try again.",
      });
    }
  }, [activeDiscussion, pendingGeneration, dualModelSettings.builder, handleCreatePlan, handleSendMessage, toast, settings, setDiscussionHistory, setActiveDiscussion, setPendingGeneration]);

  return {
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
    targetedPatch,
    setTargetedPatch,
    parallelDAGState,
  };
}
