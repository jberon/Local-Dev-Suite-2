import { queryClient } from "@/lib/queryClient";
import { trackEvent } from "@/lib/analytics";
import { updateOrAddAction } from "@/hooks/use-generation-orchestrator";
import type { Action } from "@/components/action-group-row";
import type { MobileTab } from "@/components/mobile-tab-bar";
import type { TaskItem } from "@/components/task-progress-panel";
import type { LLMSettings } from "@shared/schema";
import type { ParallelDAGState } from "@/components/parallel/types";

export interface PatchChange {
  path: string;
  originalCode: string;
  patchedCode: string;
  explanations: string[];
}

export interface TargetedPatchData {
  status: string;
  changes: PatchChange[];
  totalDiffs: number;
  appliedDiffs: number;
}

export interface SSEHandlerDeps {
  settings: LLMSettings;
  isMobile: boolean;
  setOrchestratorPhase: (v: string | null) => void;
  setOrchestratorThinking: (v: { model: string; content: string } | null) => void;
  setOrchestratorTasks: (v: { tasks: TaskItem[]; completedCount: number; totalCount: number }) => void;
  setGenerationPhase: (v: string | null) => void;
  setStreamingCode: (v: string) => void;
  setShowCelebration: (v: boolean) => void;
  setCurrentActions: React.Dispatch<React.SetStateAction<Action[]>>;
  setPanel: (key: string, value: boolean) => void;
  setPreviewReady: (v: boolean) => void;
  handleMobileTabChange: (tab: MobileTab) => void;
  toast: (opts: { title: string; description: string; variant?: "default" | "destructive" }) => void;
  setWebSearchPermissionPending?: (v: { message: string; needsApiKey: boolean; pendingContent?: string } | null) => void;
  setTargetedPatch?: (v: TargetedPatchData | null) => void;
  setParallelDAGState?: (v: ParallelDAGState | null) => void;
}

export async function processOrchestratorStream(
  projectId: string,
  content: string,
  deps: SSEHandlerDeps,
) {
  const {
    settings, isMobile, setOrchestratorPhase, setOrchestratorThinking,
    setOrchestratorTasks, setGenerationPhase, setStreamingCode,
    setShowCelebration, setCurrentActions, setPanel, setPreviewReady,
    handleMobileTabChange, toast,
  } = deps;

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
            } else if (data.type === "generation_retry") {
              setGenerationPhase(`Retrying with adjusted settings (${data.attempt}/${data.maxRetries})...`);
              setCurrentActions(prev => updateOrAddAction(prev, {
                type: "refresh",
                label: `Retry ${data.attempt}/${data.maxRetries}: ${data.adjustment?.slice(0, 60) || "Adjusting parameters"}`,
                status: "running"
              }));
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
            } else if (data.type === "parallel_dag_update") {
              if (deps.setParallelDAGState && data.dagState && data.dagState.taskId && Array.isArray(data.dagState.nodes)) {
                const dagState: ParallelDAGState = {
                  taskId: data.dagState.taskId,
                  nodes: data.dagState.nodes,
                  edges: data.dagState.edges || [],
                  groups: data.dagState.groups || [],
                  metrics: data.dagState.metrics || { maxParallelism: 1, criticalPathLength: 1, estimatedSpeedup: 1 },
                  wallClockMs: data.dagState.wallClockMs || 0,
                  totalCpuMs: data.dagState.totalCpuMs || 0,
                  status: data.dagState.status || "pending",
                };
                deps.setParallelDAGState(dagState);
              }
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
            } else if (data.type === "preflight_check") {
              if (data.status === "running") {
                setGenerationPhase("Running pre-flight checks...");
              } else if (data.status === "passed") {
                setGenerationPhase("Pre-flight checks passed");
              } else if (data.status === "failed") {
                setGenerationPhase("Pre-flight check found issues, fixing...");
              } else if (data.status === "fixed") {
                setGenerationPhase("Pre-flight issues fixed");
              } else if (data.status === "skipped") {
                setGenerationPhase("Finalizing...");
              }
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
}

export async function processProductionStream(
  projectId: string,
  content: string,
  deps: SSEHandlerDeps,
) {
  const {
    settings, isMobile, setOrchestratorPhase, setOrchestratorThinking,
    setGenerationPhase, setShowCelebration, setCurrentActions, setPanel,
    setPreviewReady, handleMobileTabChange, toast,
  } = deps;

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
            } else if (data.type === "generation_retry") {
              setGenerationPhase(`Retrying with adjusted settings (${data.attempt}/${data.maxRetries})...`);
              setCurrentActions(prev => updateOrAddAction(prev, {
                type: "refresh",
                label: `Retry ${data.attempt}/${data.maxRetries}: ${data.adjustment?.slice(0, 60) || "Adjusting parameters"}`,
                status: "running"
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
}

export async function processChatStream(
  response: Response,
  projectId: string,
  content: string,
  deps: SSEHandlerDeps,
) {
  const { setGenerationPhase, setStreamingCode, setWebSearchPermissionPending, setTargetedPatch, toast } = deps;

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
              setWebSearchPermissionPending?.({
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
              setGenerationPhase(`Decomposing: step ${data.stepNumber} of ${data.totalSteps} — ${data.description?.substring(0, 50) || 'Processing'}...`);
            } else if (data.type === "decomposition") {
              setGenerationPhase(`Decomposing: step ${data.currentStep || 1} of ${data.totalSteps || 0} — ${data.stepDescription || 'Breaking down features'}`);
            } else if (data.type === "preflight_check") {
              if (data.status === "running") {
                setGenerationPhase("Running pre-flight checks...");
              } else if (data.status === "passed") {
                setGenerationPhase("Pre-flight checks passed");
              } else if (data.status === "failed") {
                setGenerationPhase("Pre-flight check found issues, fixing...");
              } else if (data.status === "fixed") {
                setGenerationPhase("Pre-flight issues fixed");
              } else if (data.status === "skipped") {
                setGenerationPhase("Finalizing...");
              }
            } else if (data.type === "build_mode") {
              const modeLabel = data.label || data.mode;
              const autoTag = data.autoDetected ? " (auto)" : "";
              if (data.mode === "quick-fix") {
                setGenerationPhase(`${modeLabel}${autoTag} — fast path`);
              } else if (data.mode === "deep-build") {
                setGenerationPhase(`${modeLabel}${autoTag} — Decomposing features into components`);
              } else {
                setGenerationPhase(`${modeLabel}${autoTag} — ${data.estimatedTime}`);
              }
              if (data.enableContinuousWork) {
                setGenerationPhase(`${modeLabel} — Deep pipeline with continuous refinement`);
              }
            } else if (data.type === "decomposition_progress") {
              const step = data.currentStep || 0;
              const total = data.totalSteps || 0;
              const desc = data.description || "Processing";
              setGenerationPhase(`Decomposing: step ${step} of ${total} — ${desc}`);
            } else if (data.type === "multi_pass_progress") {
              const pass = data.currentPass || 0;
              const total = data.totalPasses || 3;
              setGenerationPhase(`Multi-pass refinement: pass ${pass} of ${total}`);
            } else if (data.type === "best_of_n_progress") {
              const candidates = data.candidates || 0;
              const bestScore = data.bestScore;
              const scoreText = bestScore !== undefined ? ` — best score: ${bestScore}/100` : "";
              setGenerationPhase(`Best-of-N: ${candidates} candidate(s) evaluated${scoreText}`);
            } else if (data.type === "deep_build_continuous") {
              const autonomyTag = data.autonomyLevel ? ` (${data.autonomyLevel} autonomy)` : "";
              const iterText = data.iteration ? `iteration ${data.iteration}` : "";
              setGenerationPhase(`Continuous refinement active${iterText ? ` — ${iterText}` : ""}${autonomyTag}`);
            } else if (data.type === "deep_build_hint") {
              setGenerationPhase("Deep Build complete — continuous work available");
            } else if (data.type === "scope_analysis") {
              const strategyLabel = data.strategy === "targeted-patch"
                ? "Surgical patch"
                : data.strategy === "section-rewrite"
                ? "Section rewrite"
                : "Full regeneration";
              setGenerationPhase(`${strategyLabel}: ${data.reason}`);
            } else if (data.type === "component_recommendations") {
              if (data.recommendations && data.recommendations.length > 0) {
                setGenerationPhase(`Found ${data.recommendations.length} reusable component pattern(s)`);
              }
            } else if (data.type === "targeted_patch") {
              if ((data.status === "preview" || data.status === "applied") && setTargetedPatch) {
                setTargetedPatch({
                  status: data.status,
                  changes: data.changes || [],
                  totalDiffs: data.totalDiffs || 0,
                  appliedDiffs: data.appliedDiffs || 0,
                });
                setGenerationPhase(data.status === "preview"
                  ? `Review ${data.appliedDiffs} targeted change(s)`
                  : `Applied ${data.appliedDiffs} targeted change(s)`);
              }
            } else if (data.type === "generation_retry") {
              setGenerationPhase(`Retrying with adjusted settings (${data.attempt}/${data.maxRetries})...`);
            } else if (data.type === "status") {
              setGenerationPhase(data.message);
            } else if (data.type === "error") {
              const rawError = data.error || "";
              let friendlyMessage = rawError;

              if (rawError.includes("ECONNREFUSED") || rawError.includes("Connection refused")) {
                friendlyMessage = "LM Studio is not running or the server URL is wrong. Open LM Studio and start the server, or check your connection settings.";
              } else if (rawError.includes("ETIMEDOUT") || rawError.includes("timeout") || rawError.includes("Timeout")) {
                friendlyMessage = "The AI model took too long to respond. Try a shorter prompt, a smaller model, or check if LM Studio is under heavy load.";
              } else if (rawError.includes("ENOTFOUND") || rawError.includes("getaddrinfo")) {
                friendlyMessage = "Could not find the server. Check the URL in your connection settings.";
              } else if (rawError.includes("401") || rawError.includes("Unauthorized")) {
                friendlyMessage = "API key is invalid or missing. Check your cloud provider settings.";
              } else if (rawError.includes("429") || rawError.includes("rate limit")) {
                friendlyMessage = "Rate limit exceeded. Wait a moment and try again, or switch to a different model.";
              } else if (rawError.includes("model") && rawError.includes("not found")) {
                friendlyMessage = "The selected model was not found. Make sure a model is loaded in LM Studio or check your model settings.";
              } else if (!friendlyMessage) {
                friendlyMessage = "Something went wrong during generation. Check that your AI model is connected and try again.";
              }

              toast({
                title: "Generation Failed",
                description: friendlyMessage,
                variant: "destructive",
              });
              await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
              trackEvent("generation_failed", projectId || undefined, {
                error: rawError,
              });
            }
          } catch {
          }
        }
      }
    }
  }
}
