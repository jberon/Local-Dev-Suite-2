import { memo, useState, useCallback } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { FolderTree, Database, Brain, TestTube, Router, Layers, Library, GitCompare, AlertCircle } from "lucide-react";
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
import { ComponentLibraryPanel } from "@/components/component-library-panel";
import { VersionHistoryPanel } from "@/components/version-history-panel";
import { ErrorRecoveryPanel, type ErrorEntry } from "@/components/error-recovery-panel";
import { ShareProjectDialog } from "@/components/share-project-dialog";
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
  showComponentLibrary: boolean;
  showVersionHistory: boolean;
  showErrorRecovery: boolean;
  showShareDialog: boolean;
  setPanel: (panel: string, value: boolean) => void;
  activeProjectId: string | null;
  activeProject: {
    id?: string;
    generatedFiles?: GeneratedFile[];
    generatedCode?: string;
    name?: string;
    description?: string;
    messages?: any[];
    lastPrompt?: string;
  } | null | undefined;
  projects: Array<{
    id: string;
    name: string;
    generatedFiles?: GeneratedFile[];
    generatedCode?: string;
  }>;
  settings: LLMSettings;
  selectedFile: GeneratedFile | null;
  setSelectedFile: (file: GeneratedFile | null) => void;
  isGenerating: boolean;
  isPlanning: boolean;
  streamingCode: string;
  dreamTeamSettings: { enabled: boolean };
  startDreamTeamDiscussion: (name: string, description: string) => void;
  toast: (opts: { title: string; description?: string }) => void;
  errors: ErrorEntry[];
  onFixError: (error: ErrorEntry, suggestion: string) => void;
  onDismissError: (errorId: string) => void;
  onDismissAllErrors: () => void;
  isFixingError: boolean;
  onRestoreVersion: (code: string, files: Array<{ path: string; content: string }>) => void;
  onUseComponentInPrompt: (ref: string) => void;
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
  showComponentLibrary,
  showVersionHistory,
  showErrorRecovery,
  showShareDialog,
  setPanel,
  activeProjectId,
  activeProject,
  projects,
  settings,
  selectedFile,
  setSelectedFile,
  isGenerating,
  isPlanning,
  streamingCode,
  dreamTeamSettings,
  startDreamTeamDiscussion,
  toast,
  errors,
  onFixError,
  onDismissError,
  onDismissAllErrors,
  isFixingError,
  onRestoreVersion,
  onUseComponentInPrompt,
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
            <SheetDescription className="sr-only">Browse and select generated project files</SheetDescription>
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
            <SheetDescription className="sr-only">Explore and manage your project database</SheetDescription>
          </SheetHeader>
          <div className="h-[calc(100vh-60px)]">
            <DatabasePanel />
          </div>
        </SheetContent>
      </Sheet>
      
      <Sheet open={showAIInsights} onOpenChange={(v) => setPanel('showAIInsights', v)}>
        <SheetContent side="right" className="w-[450px] sm:max-w-[450px] p-0" aria-describedby="ai-insights-desc">
          <span id="ai-insights-desc" className="sr-only">AI-powered insights and suggestions for your project</span>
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
            <SheetDescription className="sr-only">Run automated tests on your generated code</SheetDescription>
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
            <SheetDescription className="sr-only">Configure how prompts are routed to different AI models</SheetDescription>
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
            <SheetDescription className="sr-only">Manage parallel task execution settings</SheetDescription>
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
            <SheetDescription className="sr-only">View AI model performance metrics and analytics</SheetDescription>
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

      <Sheet open={showComponentLibrary} onOpenChange={(v) => setPanel('showComponentLibrary', v)}>
        <SheetContent side="right" className="w-[500px] sm:max-w-[500px] p-0">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2">
              <Library className="h-5 w-5" />
              Component Library
            </SheetTitle>
            <SheetDescription className="sr-only">Browse reusable components extracted from your projects</SheetDescription>
          </SheetHeader>
          <div className="h-[calc(100vh-60px)] overflow-y-auto p-4">
            <ComponentLibraryPanel
              projects={projects.map(p => ({
                id: p.id,
                name: p.name,
                generatedFiles: p.generatedFiles,
                generatedCode: p.generatedCode,
              }))}
              onUseInPrompt={onUseComponentInPrompt}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showVersionHistory} onOpenChange={(v) => setPanel('showVersionHistory', v)}>
        <SheetContent side="right" className="w-[500px] sm:max-w-[500px] p-0">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2">
              <GitCompare className="h-5 w-5" />
              Version History
            </SheetTitle>
            <SheetDescription className="sr-only">View and restore previous versions of your project</SheetDescription>
          </SheetHeader>
          <div className="h-[calc(100vh-60px)] overflow-y-auto p-4">
            {activeProjectId && (
              <VersionHistoryPanel
                projectId={activeProjectId}
                currentCode={activeProject?.generatedCode || streamingCode || ""}
                currentFiles={(activeProject?.generatedFiles || []).map(f => ({ path: f.path, content: f.content }))}
                lastPrompt={activeProject?.lastPrompt || ""}
                onRestore={onRestoreVersion}
                isGenerating={isGenerating}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showErrorRecovery} onOpenChange={(v) => setPanel('showErrorRecovery', v)}>
        <SheetContent side="right" className="w-[500px] sm:max-w-[500px] p-0">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Error Recovery
            </SheetTitle>
            <SheetDescription className="sr-only">Review and fix generation errors with suggested solutions</SheetDescription>
          </SheetHeader>
          <div className="h-[calc(100vh-60px)] overflow-y-auto p-4">
            <ErrorRecoveryPanel
              errors={errors}
              onFixError={onFixError}
              onDismiss={onDismissError}
              onDismissAll={onDismissAllErrors}
              isFixing={isFixingError}
              lastPrompt={activeProject?.lastPrompt}
            />
          </div>
        </SheetContent>
      </Sheet>

      <ShareProjectDialog
        open={showShareDialog}
        onOpenChange={(v) => setPanel('showShareDialog', v)}
        project={activeProject ? {
          id: activeProject.id || activeProjectId || "",
          name: activeProject.name || "Untitled",
          description: activeProject.description,
          generatedCode: activeProject.generatedCode,
          generatedFiles: activeProject.generatedFiles,
          messages: activeProject.messages,
          lastPrompt: activeProject.lastPrompt,
        } : null}
      />
    </>
  );
}
