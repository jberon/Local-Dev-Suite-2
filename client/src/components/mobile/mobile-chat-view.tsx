import { memo } from "react";
import { ChatPanel } from "@/components/chat-panel";
import { AIThinkingPanel } from "@/components/ai-thinking-panel";
import { DreamTeamThinkingTab } from "@/components/dream-team-thinking-tab";
import { ErrorRecovery } from "@/components/error-recovery";
import { PlanModeTaskList, PlanProgress, type PlanTask } from "@/components/plan-mode-task-list";
import { PlanModeInfo, DiscussModeInfo, type AgentMode } from "@/components/plan-build-mode-toggle";
import { TaskProgressPanel, type TaskItem } from "@/components/task-progress-panel";
import type { MobileTab } from "@/components/mobile-tab-bar";
import type { Project, LLMSettings, DataModel, DreamTeamSettings as DreamTeamSettingsType, DreamTeamDiscussion } from "@shared/schema";
import type { Attachment } from "@/hooks/use-file-attachments";
import type { Action } from "@/components/action-group-row";

const MemoizedChatPanel = memo(ChatPanel);
const MemoizedAIThinkingPanel = memo(AIThinkingPanel);
const MemoizedDreamTeamThinkingTab = memo(DreamTeamThinkingTab);

export interface MobileChatViewProps {
  activeProject: Project | undefined;
  activeProjectId: string;
  isGenerating: boolean;
  isPlanning: boolean;
  isBuilding: boolean;
  lastError: { message: string; prompt?: string } | null;
  handleRetryFromError: (prompt?: string) => void;
  checkConnection: () => void;
  settings: LLMSettings;
  orchestratorThinking: { model: string; content: string } | null;
  orchestratorPhase: string | null;
  dreamTeamExpanded: boolean;
  setDreamTeamExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  generationPhase: string | null;
  streamingCode: string;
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
  llmConnected: boolean | null;
  queueStatus: any;
  discussionHistory: DreamTeamDiscussion[];
  dreamTeamSettings: DreamTeamSettingsType;
  handleMobileTabChange: (tab: MobileTab) => void;
}

export function MobileChatView({
  activeProject,
  activeProjectId,
  isGenerating,
  isPlanning,
  isBuilding,
  lastError,
  handleRetryFromError,
  checkConnection,
  settings,
  orchestratorThinking,
  orchestratorPhase,
  dreamTeamExpanded,
  setDreamTeamExpanded,
  generationPhase,
  streamingCode,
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
  llmConnected,
  queueStatus,
  discussionHistory,
  dreamTeamSettings,
  handleMobileTabChange,
}: MobileChatViewProps) {
  return (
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
  );
}
