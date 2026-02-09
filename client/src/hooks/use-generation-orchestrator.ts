import { useState, useCallback, useRef } from "react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { trackEvent } from "@/lib/analytics";
import { useToast } from "@/hooks/use-toast";
import { useGeneration } from "@/contexts/generation-context";
import { useHomePanels } from "@/contexts/home-panels-context";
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
      setOrchestratorPhase("planning");
      setOrchestratorThinking(null);
      setGenerationPhase("AI Dream Team analyzing...");

      const response = await fetch(`/api/projects/${projectId}/dream-team`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, settings }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error("No response body");
      }

      let accumulatedCode = "";
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const event of events) {
          const lines = event.split("\n");
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.slice(6));

                if (data.type === "phase") {
                  setOrchestratorPhase(data.phase);
                  setGenerationPhase(data.message);
                  setCurrentActions(prev => updateOrAddAction(prev, {
                    type: data.phase === "planning" ? "thinking" : "generate",
                    label: data.message,
                    status: "running"
                  }));
                } else if (data.type === "thinking") {
                  setOrchestratorThinking({ model: data.model, content: data.content });
                  setCurrentActions(prev => updateOrAddAction(prev, {
                    type: "thinking",
                    label: data.content?.slice(0, 50) + (data.content?.length > 50 ? "..." : ""),
                    status: "completed"
                  }));
                } else if (data.type === "chunk") {
                  accumulatedCode += data.content;
                  const cleaned = accumulatedCode
                    .replace(/^```(?:jsx?|javascript|typescript|tsx)?\n?/gm, "")
                    .replace(/```$/gm, "");
                  setStreamingCode(cleaned);
                } else if (data.type === "validation") {
                  if (!data.valid) {
                    setGenerationPhase(`Fixing ${data.errors.length} issue(s)...`);
                    setCurrentActions(prev => updateOrAddAction(prev, {
                      type: "check",
                      label: `Fixing ${data.errors.length} issue(s)`,
                      status: "running"
                    }));
                  }
                } else if (data.type === "fix_attempt") {
                  setGenerationPhase(`Auto-fix attempt ${data.attempt}/${data.max}...`);
                  setCurrentActions(prev => updateOrAddAction(prev, {
                    type: "refresh",
                    label: `Fix attempt ${data.attempt}/${data.max}`,
                    status: "running"
                  }));
                } else if (data.type === "tasks_updated") {
                  setOrchestratorTasks({
                    tasks: data.tasks.map((t: any) => ({
                      id: t.id,
                      title: t.title,
                      description: t.description,
                      status: t.status,
                    })),
                    completedCount: data.completedCount,
                    totalCount: data.totalCount,
                  });
                } else if (data.type === "search") {
                  setGenerationPhase(`Web search: ${data.query}`);
                  setOrchestratorThinking({ model: "web_search", content: `Searching: ${data.query}` });
                  setCurrentActions(prev => updateOrAddAction(prev, {
                    type: "search",
                    label: `Searching: ${data.query}`,
                    status: "running"
                  }));
                } else if (data.type === "search_result") {
                  setGenerationPhase(`Found ${data.results?.length || 0} results for: ${data.query}`);
                } else if (data.type === "done") {
                  setCurrentActions([]);
                  await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
                  if (data.success) {
                    setShowCelebration(true);
                    setPanel('showQuickUndo', true);
                    if (isMobile) {
                      setPreviewReady(true);
                      handleMobileTabChange("preview");
                    }
                    toast({
                      title: "AI Dream Team Complete!",
                      description: "Your app was built by the planning & building models working together.",
                    });
                  }
                  return data.project;
                } else if (data.type === "error") {
                  throw new Error(data.message || data.error);
                }
              } catch (e: unknown) {
                if (e instanceof SyntaxError) continue;
                throw e;
              }
            }
          }
        }
      }
    },
    [settings, toast, isMobile, setPreviewReady, handleMobileTabChange, setPanel, setGenerationPhase, setStreamingCode, setShowCelebration, setOrchestratorPhase, setOrchestratorThinking, setOrchestratorTasks]
  );

  const handleProductionGeneration = useCallback(
    async (projectId: string, content: string) => {
      setOrchestratorPhase("planning");
      setOrchestratorThinking(null);
      setGenerationPhase("Production Mode: Designing architecture...");

      const response = await fetch(`/api/projects/${projectId}/production`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, settings }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error("No response body");
      }

      let buffer = "";
      let qualityScore = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const event of events) {
          const lines = event.split("\n");
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.slice(6));

                if (data.type === "phase") {
                  setOrchestratorPhase(data.phase);
                  setGenerationPhase(data.message);
                  setCurrentActions(prev => updateOrAddAction(prev, {
                    type: data.phase === "planning" ? "thinking" : data.phase === "building" ? "code" : "generate",
                    label: data.message,
                    status: "running"
                  }));
                } else if (data.type === "thinking") {
                  setOrchestratorThinking({ model: data.model, content: data.content });
                  setCurrentActions(prev => updateOrAddAction(prev, {
                    type: "thinking",
                    label: data.content?.slice(0, 50) + (data.content?.length > 50 ? "..." : ""),
                    status: "completed"
                  }));
                } else if (data.type === "file_start") {
                  setGenerationPhase(`Generating ${data.file}...`);
                  setCurrentActions(prev => updateOrAddAction(prev, {
                    type: "file_edit",
                    label: `Creating ${data.file}`,
                    status: "running"
                  }));
                } else if (data.type === "file_complete") {
                  setGenerationPhase(`Completed ${data.file} (${Math.round(data.size / 1024)}KB)`);
                  setCurrentActions(prev => prev.map(a =>
                    a.label?.includes(data.file) ? { ...a, status: "completed" as const } : a
                  ));
                } else if (data.type === "quality_score") {
                  qualityScore = data.score;
                  setGenerationPhase(`Quality Score: ${data.score}/100`);
                  setCurrentActions(prev => updateOrAddAction(prev, {
                    type: "check",
                    label: `Quality check: ${data.score}/100`,
                    status: "completed"
                  }));
                } else if (data.type === "test_result") {
                  setGenerationPhase(`Test ${data.passed ? '✓' : '✗'} ${data.file}`);
                  setCurrentActions(prev => updateOrAddAction(prev, {
                    type: data.passed ? "check" : "error",
                    label: `Test: ${data.file}`,
                    status: data.passed ? "completed" : "error"
                  }));
                } else if (data.type === "fix_attempt") {
                  setGenerationPhase(`Auto-fix attempt ${data.attempt}/${data.max}: ${data.reason}`);
                  setCurrentActions(prev => updateOrAddAction(prev, {
                    type: "refresh",
                    label: `Fix attempt ${data.attempt}/${data.max}`,
                    status: "running"
                  }));
                } else if (data.type === "file_chunk") {
                  setGenerationPhase(`Writing ${data.file}... (${Math.round((data.progress || 0) * 100)}%)`);
                } else if (data.type === "quality_issue") {
                } else if (data.type === "search") {
                  setGenerationPhase(`Web search: ${data.query}`);
                  setOrchestratorThinking({ model: "web_search", content: `Searching: ${data.query}` });
                  setCurrentActions(prev => updateOrAddAction(prev, {
                    type: "search",
                    label: `Searching: ${data.query}`,
                    status: "running"
                  }));
                } else if (data.type === "done") {
                  setCurrentActions([]);
                  await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
                  if (data.success) {
                    setShowCelebration(true);
                    setPanel('showQuickUndo', true);
                    if (isMobile) {
                      setPreviewReady(true);
                      handleMobileTabChange("preview");
                    }
                    toast({
                      title: "Production Build Complete!",
                      description: `Quality Score: ${qualityScore}/100. ${data.files?.length || 0} files generated with tests.`,
                    });
                  }
                  return data.project;
                } else if (data.type === "error") {
                  throw new Error(data.message || data.error);
                }
              } catch (e: unknown) {
                if (e instanceof SyntaxError) continue;
                throw e;
              }
            }
          }
        }
      }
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
          }).catch(() => {});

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
          const response = await fetch(`/api/projects/${projectId}/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ content, settings: effectiveSettings }),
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

          let accumulatedCode = "";
          let buffer = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });

            const events = buffer.split("\n\n");
            buffer = events.pop() || "";

            for (const event of events) {
              const lines = event.split("\n");
              for (const line of lines) {
                if (line.startsWith("data: ")) {
                  try {
                    const data = JSON.parse(line.slice(6));

                    if (data.type === "chunk") {
                      if (!accumulatedCode) {
                        setGenerationPhase("Writing code...");
                      }
                      accumulatedCode += data.content;
                      const cleaned = accumulatedCode
                        .replace(/^```(?:jsx?|javascript|typescript|tsx)?\n?/gm, "")
                        .replace(/```$/gm, "");
                      setStreamingCode(cleaned);
                    } else if (data.type === "done") {
                      setGenerationPhase("Finalizing...");
                      await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
                      trackEvent("generation_completed", projectId || undefined, {
                        type: "frontend",
                        codeLength: accumulatedCode.length,
                      });
                    } else if (data.type === "web_search_permission") {
                      setWebSearchPermissionPending({
                        message: data.message,
                        needsApiKey: data.needsApiKey,
                        pendingContent: content,
                      });
                    } else if (data.type === "pipeline_step") {
                      if (data.progress?.accumulatedCode) {
                        const cleaned = data.progress.accumulatedCode
                          .replace(/^```(?:jsx?|javascript|typescript|tsx)?\n?/gm, "")
                          .replace(/```$/gm, "");
                        setStreamingCode(cleaned);
                        accumulatedCode = data.progress.accumulatedCode;
                      }
                      if (data.progress?.stepsCompleted) {
                        setGenerationPhase(`Building step ${data.progress.stepsCompleted}...`);
                      }
                    } else if (data.type === "pipeline_step_start") {
                      setGenerationPhase(`Building step ${data.stepNumber}/${data.totalSteps}: ${data.description?.substring(0, 50) || ''}...`);
                    } else if (data.type === "status") {
                      setGenerationPhase(data.message);
                    } else if (data.type === "error") {
                      toast({
                        title: "Generation Failed",
                        description: data.error || "Could not connect to LM Studio",
                        variant: "destructive",
                      });
                      await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
                      trackEvent("generation_failed", projectId || undefined, {
                        error: data.error,
                      });
                    }
                  } catch {
                  }
                }
              }
            }
          }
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
        setStreamingCode("");
        generationRequestRef.current = null;
      }
    },
    [activeProjectId, settings, toast, projects, isGenerating, handleProductionGeneration, handleOrchestratorGeneration, setActiveProjectId, setIsGenerating, setStreamingCode, setGenerationPhase, setLastError, setShowCelebration, setPanel, setOrchestratorTasks, setOrchestratorPhase, setOrchestratorThinking, isMobile, setPreviewReady, handleMobileTabChange]
  );

  const handleCreatePlan = useCallback(async (prompt: string, dataModel?: DataModel) => {
    let projectId = activeProjectId;
    const projectName = generateProjectName(prompt);

    if (!projectId) {
      const response = await apiRequest("POST", "/api/projects", {
        name: projectName,
        messages: [],
      });
      const newProject = await response.json();
      await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      projectId = newProject.id;
      setActiveProjectId(projectId);
    }

    setIsPlanning(true);
    setStreamingPlan("");
    setGenerationPhase("Creating plan...");

    try {
      const response = await fetch(`/api/projects/${projectId}/plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          plannerSettings: dualModelSettings.planner,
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

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value);
        const lines = text.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.type === "chunk") {
                setStreamingPlan((prev: string) => prev + data.content);
              } else if (data.type === "plan") {
                await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
                toast({
                  title: "Plan Created",
                  description: "Review the plan and approve it to start building.",
                });
              } else if (data.type === "error") {
                throw new Error(data.error);
              }
            } catch (parseError) {
            }
          }
        }
      }
    } catch (error: unknown) {
      toast({
        title: "Planning Error",
        description: getErrorMessage(error) || "Failed to create plan",
        variant: "destructive",
      });
    } finally {
      setIsPlanning(false);
      setGenerationPhase(null);
      setStreamingPlan("");
    }
  }, [activeProjectId, dualModelSettings.planner, toast, setActiveProjectId, setIsPlanning, setStreamingPlan, setGenerationPhase]);

  const handleApprovePlan = useCallback(async () => {
    if (!activeProjectId) return;

    setIsApproving(true);
    try {
      await apiRequest("POST", `/api/projects/${activeProjectId}/plan/approve`);
      await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Plan Approved",
        description: "Ready to start building!",
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error) || "Failed to approve plan",
        variant: "destructive",
      });
    } finally {
      setIsApproving(false);
    }
  }, [activeProjectId, toast, setIsApproving]);

  const handleRejectPlan = useCallback(async () => {
    if (!activeProjectId) return;

    try {
      await apiRequest("DELETE", `/api/projects/${activeProjectId}/plan`);
      await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setDetectedIntent(null);
      toast({
        title: "Plan Rejected",
        description: "You can create a new plan with different requirements.",
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error) || "Failed to reject plan",
        variant: "destructive",
      });
    }
  }, [activeProjectId, toast, setDetectedIntent]);

  const handleStartBuild = useCallback(async () => {
    if (!activeProjectId) return;

    setIsBuilding(true);
    setStreamingCode("");
    let accumulatedBuildCode = "";

    try {
      const response = await fetch(`/api/projects/${activeProjectId}/build`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          builderSettings: dualModelSettings.builder,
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

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value);
        const lines = text.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.type === "chunk") {
                accumulatedBuildCode += data.content;
                setStreamingCode(accumulatedBuildCode);
              } else if (data.type === "done") {
                await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
                setShowCelebration(true);
                setPanel('showQuickUndo', true);
                if (isMobile) {
                  setPreviewReady(true);
                  handleMobileTabChange("preview");
                }
                toast({
                  title: "Build Complete!",
                  description: "Your app has been generated successfully.",
                });
              } else if (data.type === "error") {
                throw new Error(data.error);
              }
            } catch (parseError) {
            }
          }
        }
      }
    } catch (error: unknown) {
      toast({
        title: "Build Error",
        description: getErrorMessage(error) || "Failed to build app",
        variant: "destructive",
      });
    } finally {
      setIsBuilding(false);
    }
  }, [activeProjectId, dualModelSettings.builder, toast, setIsBuilding, setStreamingCode, setShowCelebration, setPanel, isMobile, setPreviewReady, handleMobileTabChange]);

  const handleStartBuildingFromPlan = useCallback(async (selectedTasks: Array<{ id: string; title: string; description?: string; fileTarget?: string; type?: string; selected?: boolean }>, buildProjectId?: string) => {
    if (selectedTasks.length === 0) return;

    const targetProjectId = buildProjectId || activeProjectId;

    setAgentMode("build");
    setCurrentPlanTaskIndex(0);
    setIsBuilding(true);
    generationRequestRef.current = null;

    try {
      for (let i = 0; i < selectedTasks.length; i++) {
        setCurrentPlanTaskIndex(i);
        const task = selectedTasks[i];

        generationRequestRef.current = null;

        await handleSendMessage(
          `Build task: ${task.title}${task.description ? `\n\nDetails: ${task.description}` : ""}${task.fileTarget ? `\n\nTarget file: ${task.fileTarget}` : ""}`,
          undefined,
          undefined,
          undefined,
          undefined,
          true,
          targetProjectId || undefined
        );
      }

      toast({
        title: "Build Complete",
        description: `Successfully completed ${selectedTasks.length} tasks from your plan.`,
      });
    } catch (error: unknown) {
      toast({
        title: "Build Error",
        description: getErrorMessage(error) || "Failed to complete build",
        variant: "destructive",
      });
    } finally {
      setIsBuilding(false);
      setCurrentPlanTaskIndex(-1);
      setPlanTasks([]);
    }
  }, [handleSendMessage, toast, activeProjectId, setAgentMode, setCurrentPlanTaskIndex, setIsBuilding, setPlanTasks]);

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
  };
}
