import { memo } from "react";
import { PreviewPanel } from "@/components/preview-panel";
import { PlanReviewPanel } from "@/components/plan-review-panel";
import { queryClient } from "@/lib/queryClient";
import { Loader2, Eye } from "lucide-react";
import type { Project, LLMSettings, DataModel } from "@shared/schema";

const MemoizedPreviewPanel = memo(PreviewPanel);

export interface MobilePreviewViewProps {
  activeProject: Project | undefined;
  activeProjectId: string;
  isGenerating: boolean;
  isPlanning: boolean;
  isBuilding: boolean;
  isApproving: boolean | null;
  displayCode: string;
  generationPhase: string | null;
  streamingCode: string;
  setStreamingCode: (code: string) => void;
  settings: LLMSettings;
  handleSendMessage: (content: string, dataModel?: DataModel) => void;
  handleApprovePlan: () => void;
  handleRejectPlan: () => void;
  handleStartBuild: () => void;
  handleDownload: () => void;
}

export function MobilePreviewView({
  activeProject,
  activeProjectId,
  isGenerating,
  isPlanning,
  isBuilding,
  isApproving,
  displayCode,
  generationPhase,
  streamingCode,
  setStreamingCode,
  settings,
  handleSendMessage,
  handleApprovePlan,
  handleRejectPlan,
  handleStartBuild,
  handleDownload,
}: MobilePreviewViewProps) {
  return (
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
  );
}
