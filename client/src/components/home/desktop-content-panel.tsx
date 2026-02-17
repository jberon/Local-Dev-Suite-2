import { memo } from "react";
import { PreviewPanel } from "@/components/preview-panel";
import { GenerationWizard } from "@/components/generation-wizard";
import { PlanReviewPanel } from "@/components/plan-review-panel";
import { DreamTeamFullPanel } from "@/components/dream-team-full-panel";
import { LivePreviewIndicator } from "@/components/live-preview-indicator";
import { PlanModeInfo, DiscussModeInfo, type AgentMode } from "@/components/plan-build-mode-toggle";
import { Terminal, Loader2, Users } from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import type { Project, LLMSettings, DreamTeamSettings as DreamTeamSettingsType, DreamTeamDiscussion, DataModel, GeneratedFile } from "@shared/schema";

const MemoizedPreviewPanel = memo(PreviewPanel);

interface DesktopContentPanelProps {
  centerTab: "preview" | "console" | "team";
  setCenterTab: (tab: "preview" | "console" | "team") => void;
  displayCode: string;
  isGenerating: boolean;
  isPlanning: boolean;
  isBuilding: boolean;
  isApproving: boolean;
  generationPhase: string | null;
  activeProject: Project | undefined;
  activeProjectId: string | null;
  agentMode: AgentMode;
  isFeatureVisible: (feature: string) => boolean;
  activeDiscussion: DreamTeamDiscussion | null;
  llmConnected: boolean | null;
  checkConnection: () => void;
  settings: LLMSettings;
  dreamTeamSettings: DreamTeamSettingsType;
  discussionHistory: DreamTeamDiscussion[];
  isDiscussionGenerating: boolean;
  handleIntelligentGenerate: (content: string, dataModel?: DataModel) => Promise<void>;
  handleApprovePlan: () => void;
  handleRejectPlan: () => void;
  handleStartBuild: () => void;
  handleDownload: () => void;
  handleSendMessage: (content: string, dataModel?: DataModel) => Promise<void>;
  handleDreamTeamResponse: (response: string) => void;
  setStreamingCode: (code: string) => void;
  streamingCode: string;
  livePreviewEnabled?: boolean;
  onToggleLivePreview?: (enabled: boolean) => void;
}

export function DesktopContentPanel({
  centerTab,
  setCenterTab,
  displayCode,
  isGenerating,
  isPlanning,
  isBuilding,
  isApproving,
  generationPhase,
  activeProject,
  activeProjectId,
  agentMode,
  isFeatureVisible,
  activeDiscussion,
  llmConnected,
  checkConnection,
  settings,
  dreamTeamSettings,
  discussionHistory,
  isDiscussionGenerating,
  handleIntelligentGenerate,
  handleApprovePlan,
  handleRejectPlan,
  handleStartBuild,
  handleDownload,
  handleSendMessage,
  handleDreamTeamResponse,
  setStreamingCode,
  streamingCode,
  livePreviewEnabled = true,
  onToggleLivePreview,
}: DesktopContentPanelProps) {
  const isEmpty = !displayCode && !isGenerating && !isPlanning && (!activeProject?.messages || activeProject.messages.length === 0) && !activeProject?.plan && (!activeProject?.generatedFiles || activeProject.generatedFiles.length === 0);
  const showPlanReview = activeProject?.plan && !displayCode && !isBuilding;
  const showLoading = !displayCode && isGenerating;

  return (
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
        {isEmpty ? (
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
        ) : showPlanReview ? (
          <div className="h-full max-w-3xl mx-auto">
            <PlanReviewPanel
              plan={activeProject!.plan!}
              onApprove={handleApprovePlan}
              onReject={handleRejectPlan}
              onBuild={handleStartBuild}
              isApproving={isApproving}
              isBuilding={isBuilding}
            />
          </div>
        ) : showLoading ? (
          <div className="flex flex-col items-center justify-center h-full">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mb-4" />
            <p className="text-sm font-medium text-foreground" data-testid="text-app-starting">Your app is starting</p>
            {generationPhase && (
              <p className="text-xs text-muted-foreground mt-2">{generationPhase}</p>
            )}
          </div>
        ) : centerTab === "preview" ? (
          <div className="relative w-full h-full">
            {isGenerating && livePreviewEnabled && streamingCode && (
              <LivePreviewIndicator
                isGenerating={isGenerating}
                streamingCode={streamingCode}
                generationPhase={generationPhase || undefined}
                livePreviewEnabled={livePreviewEnabled}
                onToggleLivePreview={onToggleLivePreview}
              />
            )}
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
          </div>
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
  );
}
