import { memo } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { FolderTree, Database, Brain, TestTube, Router, Layers } from "lucide-react";
import { FileExplorer } from "@/components/file-explorer";
import { DatabasePanel } from "@/components/database-panel";
import { AIInsightsPanel } from "@/components/ai-insights-panel";
import { SelfTestingPanel } from "@/components/self-testing-panel";
import { SmartModelSettings } from "@/components/smart-model-settings";
import { ParallelExecutionPanel } from "@/components/parallel-execution-panel";
import { IntelligenceDashboardPanel } from "@/components/intelligence-dashboard-panel";
import { ProjectTeamPanel } from "@/components/project-team-panel";
import { ImageImportDialog } from "@/components/image-import-dialog";
import { HooksConfigDialog } from "@/components/hooks-config-dialog";
import type { GeneratedFile, LLMSettings } from "@shared/schema";

const MemoizedFileExplorer = memo(FileExplorer);
const MemoizedProjectTeamPanel = memo(ProjectTeamPanel);

interface SidePanelsProps {
  showFileExplorer: boolean;
  showDatabasePanel: boolean;
  showAIInsights: boolean;
  showSelfTesting: boolean;
  showSmartModel: boolean;
  showParallelExecution: boolean;
  showIntelligenceDashboard: boolean;
  showImageImport: boolean;
  showHooksConfig: boolean;
  setPanel: (panel: string, value: boolean) => void;
  activeProjectId: string | null;
  activeProject: {
    generatedFiles?: GeneratedFile[];
    generatedCode?: string;
    name?: string;
  } | null | undefined;
  settings: LLMSettings;
  selectedFile: GeneratedFile | null;
  setSelectedFile: (file: GeneratedFile | null) => void;
  isGenerating: boolean;
  isPlanning: boolean;
  streamingCode: string;
  dreamTeamSettings: { enabled: boolean };
  startDreamTeamDiscussion: (name: string, description: string) => void;
  toast: (opts: { title: string; description?: string }) => void;
}

export function SidePanels({
  showFileExplorer,
  showDatabasePanel,
  showAIInsights,
  showSelfTesting,
  showSmartModel,
  showParallelExecution,
  showIntelligenceDashboard,
  showImageImport,
  showHooksConfig,
  setPanel,
  activeProjectId,
  activeProject,
  settings,
  selectedFile,
  setSelectedFile,
  isGenerating,
  isPlanning,
  streamingCode,
  dreamTeamSettings,
  startDreamTeamDiscussion,
  toast,
}: SidePanelsProps) {
  return (
    <>
      <Sheet open={showFileExplorer} onOpenChange={(v) => setPanel('showFileExplorer', v)}>
        <SheetContent side="left" className="w-80 p-0 sm:max-w-sm">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2 text-sm">
              <FolderTree className="h-4 w-4 text-muted-foreground" />
              Files
            </SheetTitle>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto h-[calc(100vh-57px)]">
            {settings.useDualModels && (
              <div className="p-2 border-b">
                <MemoizedProjectTeamPanel
                  projectId={activeProjectId}
                  llmSettings={{
                    endpoint: settings.endpoint,
                    plannerModel: settings.plannerModel,
                    builderModel: settings.builderModel,
                  }}
                />
              </div>
            )}
            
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
                <p className="text-sm text-muted-foreground">
                  No files generated yet
                </p>
                <p className="text-xs text-muted-foreground/70 mt-1">
                  Start a conversation to generate your app
                </p>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showDatabasePanel} onOpenChange={(v) => setPanel('showDatabasePanel', v)}>
        <SheetContent side="right" className="w-[90vw] max-w-[1200px] sm:max-w-[1200px] p-0">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Database Explorer
            </SheetTitle>
          </SheetHeader>
          <div className="h-[calc(100vh-60px)]">
            <DatabasePanel />
          </div>
        </SheetContent>
      </Sheet>
      
      <Sheet open={showAIInsights} onOpenChange={(v) => setPanel('showAIInsights', v)}>
        <SheetContent side="right" className="w-[450px] sm:max-w-[450px] p-0">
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
        <SheetContent side="right" className="w-[500px] sm:max-w-[500px] p-0">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2">
              <TestTube className="h-5 w-5" />
              Self-Testing
            </SheetTitle>
          </SheetHeader>
          <div className="h-[calc(100vh-60px)] overflow-y-auto p-4">
            <SelfTestingPanel
              projectId={activeProjectId || "default"}
              code={activeProject?.generatedCode || streamingCode || undefined}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showSmartModel} onOpenChange={(v) => setPanel('showSmartModel', v)}>
        <SheetContent side="right" className="w-[500px] sm:max-w-[500px] p-0">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2">
              <Router className="h-5 w-5" />
              Smart Model Routing
            </SheetTitle>
          </SheetHeader>
          <div className="h-[calc(100vh-60px)] overflow-y-auto p-4">
            <SmartModelSettings />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showParallelExecution} onOpenChange={(v) => setPanel('showParallelExecution', v)}>
        <SheetContent side="right" className="w-[420px] sm:max-w-[420px] p-0">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2">
              <Layers className="h-5 w-5" />
              Parallel Execution
            </SheetTitle>
          </SheetHeader>
          <div className="h-[calc(100vh-60px)] overflow-y-auto p-4">
            <ParallelExecutionPanel />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showIntelligenceDashboard} onOpenChange={(v) => setPanel('showIntelligenceDashboard', v)}>
        <SheetContent side="right" className="w-[420px] sm:max-w-[420px] p-0">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5" />
              Intelligence Dashboard
            </SheetTitle>
          </SheetHeader>
          <div className="h-[calc(100vh-60px)] overflow-y-auto p-4">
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
          toast({ title: "Design analyzed", description: "Code generation prompt ready. Paste it in the chat to generate." });
        }}
      />

      <HooksConfigDialog
        open={showHooksConfig}
        onOpenChange={(v) => setPanel('showHooksConfig', v)}
        projectId={activeProjectId}
      />
    </>
  );
}
