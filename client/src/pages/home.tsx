import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { SuccessCelebration } from "@/components/success-celebration";
import { CommandPalette } from "@/components/command-palette";
import { HomeHeader } from "@/components/home-header";
import { KeyboardShortcutsDialog } from "@/components/keyboard-shortcuts-dialog";
import { HomePanelsProvider } from "@/contexts/home-panels-context";
import { GenerationProvider } from "@/contexts/generation-context";
import { MobileHomeLayout } from "@/components/mobile-home-layout";
import { ActivityBar } from "@/components/home/activity-bar";
import { WebSearchDialog } from "@/components/home/web-search-dialog";
import { SidePanels } from "@/components/home/side-panels";
import { DesktopChatPanel } from "@/components/home/desktop-chat-panel";
import { DesktopContentPanel } from "@/components/home/desktop-content-panel";
import { HomeNoProject } from "@/components/home/home-no-project";
import { GuidedPromptEnhancer } from "@/components/guided-prompt-enhancer";
import { useProjectWorkspace } from "@/hooks/use-project-workspace";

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
  const w = useProjectWorkspace();

  if (!w.activeProjectId) {
    return (
      <HomeNoProject
        projects={w.projects}
        createProject={() => w.createProject()}
        setActiveProjectId={w.setActiveProjectId}
        setAgentMode={w.setAgentMode}
        handleIntelligentGenerate={w.handleIntelligentGenerate}
        isGenerating={w.isGenerating}
        isPlanning={w.isPlanning}
        llmConnected={w.llmConnected}
        testModeActive={w.testModeActive}
        testModeConnected={w.testModeConnected}
        showHomeSettings={w.panels.showHomeSettings}
        showHooksConfig={w.panels.showHooksConfig}
        showFeatureManifest={w.panels.showFeatureManifest}
        showBuildProgress={w.panels.showBuildProgress}
        showProjectDashboard={w.panels.showProjectDashboard}
        setPanel={w.panels.setPanel}
        settings={w.settings}
        setSettings={w.setSettings}
        checkConnection={w.checkConnection}
        toggleTheme={w.toggleTheme}
        isDarkMode={w.isDarkMode}
        navigate={w.navigate}
        toast={w.toast}
        activeProjectId={w.activeProjectId}
      />
    );
  }

  if (w.isMobile) {
    return (
      <MobileHomeLayout
        activeProject={w.activeProject}
        activeProjectId={w.activeProjectId}
        projects={w.projects}
        testModeActive={w.testModeActive}
        testModeConnected={w.testModeConnected}
        llmConnected={w.llmConnected}
        isGenerating={w.isGenerating}
        isPlanning={w.isPlanning}
        isBuilding={w.isBuilding}
        isApproving={w.isApproving}
        createProject={() => w.createProject()}
        shortcutsDialogOpen={w.shortcutsDialog.open}
        setShortcutsDialogOpen={w.shortcutsDialog.setOpen}
        swipeHandlers={w.swipeHandlers}
        mobileTab={w.mobileTab}
        handleMobileTabChange={w.handleMobileTabChange}
        lastError={w.lastError}
        handleRetryFromError={w.handleRetryFromError}
        checkConnection={w.checkConnection}
        settings={w.settings}
        setSettings={w.setSettings}
        orchestratorThinking={w.orchestratorThinking}
        orchestratorPhase={w.orchestratorPhase}
        dreamTeamExpanded={w.dreamTeamExpanded}
        setDreamTeamExpanded={w.setDreamTeamExpanded}
        generationPhase={w.generationPhase}
        streamingCode={w.streamingCode}
        setStreamingCode={w.setStreamingCode}
        orchestratorTasks={w.orchestratorTasks}
        planTasks={w.planTasks}
        setPlanTasks={w.setPlanTasks}
        handleStartBuildingFromPlan={w.handleStartBuildingFromPlan}
        planSummary={w.planSummary}
        setPlanSummary={w.setPlanSummary}
        planArchitecture={w.planArchitecture}
        setPlanArchitecture={w.setPlanArchitecture}
        currentPlanTaskIndex={w.currentPlanTaskIndex}
        agentMode={w.agentMode}
        setAgentMode={w.setAgentMode}
        currentActions={w.currentActions}
        handleIntelligentGenerate={w.handleIntelligentGenerate}
        handleSendMessage={w.handleSendMessage}
        queueStatus={w.queueStatus}
        discussionHistory={w.discussionHistory}
        dreamTeamSettings={w.dreamTeamSettings}
        activeDiscussion={w.activeDiscussion}
        handleDreamTeamResponse={w.handleDreamTeamResponse}
        isDiscussionGenerating={w.isDiscussionGenerating}
        displayCode={w.displayCode}
        handleApprovePlan={w.handleApprovePlan}
        handleRejectPlan={w.handleRejectPlan}
        handleStartBuild={w.handleStartBuild}
        handleDownload={w.handleDownload}
        showFileExplorer={w.panels.showFileExplorer}
        showDatabasePanel={w.panels.showDatabasePanel}
        showAIInsights={w.panels.showAIInsights}
        showSelfTesting={w.panels.showSelfTesting}
        showSmartModel={w.panels.showSmartModel}
        showParallelExecution={w.panels.showParallelExecution}
        showIntelligenceDashboard={w.panels.showIntelligenceDashboard}
        showImageImport={w.panels.showImageImport}
        showHomeSettings={w.panels.showHomeSettings}
        togglePanel={w.panels.togglePanel}
        setPanel={w.panels.setPanel}
        selectedFile={w.selectedFile}
        setSelectedFile={w.setSelectedFile}
        showCelebration={w.showCelebration}
        setShowCelebration={w.setShowCelebration}
        webSearchPermissionPending={w.webSearchPermissionPending}
        setWebSearchPermissionPending={w.setWebSearchPermissionPending}
        startDreamTeamDiscussion={w.startDreamTeamDiscussion}
        toggleTheme={w.toggleTheme}
        isDarkMode={w.isDarkMode}
        navigate={w.navigate}
        setActiveProjectId={w.setActiveProjectId}
        previewReady={w.previewReady}
      />
    );
  }

  return (
    <div className="flex h-screen w-full">
      <ActivityBar
        isFeatureVisible={w.isFeatureVisible}
        showFileExplorer={w.panels.showFileExplorer}
        showDatabasePanel={w.panels.showDatabasePanel}
        showBuildProgress={w.panels.showBuildProgress}
        showSelfTesting={w.panels.showSelfTesting}
        showFeatureManifest={w.panels.showFeatureManifest}
        showProjectDashboard={w.panels.showProjectDashboard}
        showAIInsights={w.panels.showAIInsights}
        showIntelligenceDashboard={w.panels.showIntelligenceDashboard}
        showParallelExecution={w.panels.showParallelExecution}
        showSmartModel={w.panels.showSmartModel}
        showImageImport={w.panels.showImageImport}
        showHooksConfig={w.panels.showHooksConfig}
        showComponentLibrary={w.panels.showComponentLibrary}
        showVersionHistory={w.panels.showVersionHistory}
        showErrorRecovery={w.panels.showErrorRecovery}
        errorCount={w.appErrors.length}
        togglePanel={w.panels.togglePanel}
        setPanel={w.panels.setPanel}
        setActiveProjectId={w.setActiveProjectId}
        llmConnected={!!w.llmConnected}
        testModeConnected={w.testModeConnected}
        health={w.health}
        checkConnection={w.checkConnection}
        isGenerating={w.isGenerating}
        isPlanning={w.isPlanning}
      />

      <div className="flex flex-col flex-1 min-w-0">
        <HomeHeader
          activeProject={w.activeProject}
          activeProjectId={w.activeProjectId}
          projects={w.projects}
          testModeActive={w.testModeActive}
          testModeConnected={w.testModeConnected}
          llmConnected={w.llmConnected}
          isGenerating={w.isGenerating}
          isPlanning={w.isPlanning}
          isBuilding={w.isBuilding}
          onCreateProject={() => w.createProject()}
          onSelectProject={(id) => w.setActiveProjectId(id)}
          onOpenShortcuts={() => w.shortcutsDialog.setOpen(true)}
        />

        <div className="flex-1 overflow-hidden relative">
          <ResizablePanelGroup direction="horizontal">
            <ResizablePanel defaultSize={30} minSize={20} maxSize={45}>
              <DesktopChatPanel
                activeProject={w.activeProject}
                activeProjectId={w.activeProjectId}
                lastError={w.lastError}
                isGenerating={w.isGenerating}
                isPlanning={w.isPlanning}
                isBuilding={w.isBuilding}
                handleRetryFromError={w.handleRetryFromError}
                checkConnection={w.checkConnection}
                isFeatureVisible={w.isFeatureVisible}
                settings={w.settings}
                orchestratorThinking={w.orchestratorThinking}
                orchestratorPhase={w.orchestratorPhase}
                dreamTeamExpanded={w.dreamTeamExpanded}
                setDreamTeamExpanded={w.setDreamTeamExpanded}
                generationPhase={w.generationPhase}
                streamingCode={w.streamingCode}
                orchestratorTasks={w.orchestratorTasks}
                planTasks={w.planTasks}
                setPlanTasks={w.setPlanTasks}
                handleStartBuildingFromPlan={w.handleStartBuildingFromPlan}
                setPlanSummary={w.setPlanSummary}
                setPlanArchitecture={w.setPlanArchitecture}
                planSummary={w.planSummary}
                planArchitecture={w.planArchitecture}
                currentPlanTaskIndex={w.currentPlanTaskIndex}
                agentMode={w.agentMode}
                setAgentMode={w.setAgentMode}
                currentActions={w.currentActions}
                handleIntelligentGenerate={w.handleIntelligentGenerate}
                llmConnected={!!w.llmConnected}
                queueStatus={w.queueStatus}
                discussionHistory={w.discussionHistory}
                dreamTeamSettings={w.dreamTeamSettings}
                setCenterTab={w.setCenterTab}
                isDiscussionGenerating={w.isDiscussionGenerating}
                handleSendMessage={w.handleSendMessage}
                externalPrompt={w.promptEnhancerInput}
              />
            </ResizablePanel>

            <ResizableHandle withHandle />

            <ResizablePanel defaultSize={70} minSize={40}>
              <DesktopContentPanel
                centerTab={w.centerTab}
                setCenterTab={w.setCenterTab}
                displayCode={w.displayCode}
                isGenerating={w.isGenerating}
                isPlanning={w.isPlanning}
                isBuilding={w.isBuilding}
                isApproving={w.isApproving}
                generationPhase={w.generationPhase}
                activeProject={w.activeProject}
                activeProjectId={w.activeProjectId}
                agentMode={w.agentMode}
                isFeatureVisible={w.isFeatureVisible}
                activeDiscussion={w.activeDiscussion}
                llmConnected={w.llmConnected}
                checkConnection={w.checkConnection}
                settings={w.settings}
                dreamTeamSettings={w.dreamTeamSettings}
                discussionHistory={w.discussionHistory}
                isDiscussionGenerating={w.isDiscussionGenerating}
                handleIntelligentGenerate={w.handleIntelligentGenerate}
                handleApprovePlan={w.handleApprovePlan}
                handleRejectPlan={w.handleRejectPlan}
                handleStartBuild={w.handleStartBuild}
                handleDownload={w.handleDownload}
                handleSendMessage={w.handleSendMessage}
                handleDreamTeamResponse={w.handleDreamTeamResponse}
                setStreamingCode={w.setStreamingCode}
                streamingCode={w.streamingCode}
                livePreviewEnabled={w.livePreviewEnabled}
                onToggleLivePreview={w.setLivePreviewEnabled}
              />
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      </div>

      <SuccessCelebration show={w.showCelebration} onComplete={() => w.setShowCelebration(false)} />

      <WebSearchDialog
        webSearchPermissionPending={w.webSearchPermissionPending}
        setWebSearchPermissionPending={w.setWebSearchPermissionPending}
        settings={w.settings}
        setSettings={w.setSettings}
        handleSendMessage={w.handleSendMessage}
        toast={w.toast}
      />
      <KeyboardShortcutsDialog
        open={w.shortcutsDialog.open}
        onOpenChange={w.shortcutsDialog.setOpen}
      />
      <CommandPalette
        onNewProject={() => w.createProject()}
        onDownload={w.activeProject ? w.handleDownload : undefined}
        onOpenSettings={() => {}}
        onOpenDreamTeam={() => {}}
        onRefreshConnection={w.checkConnection}
        onToggleTheme={w.toggleTheme}
        onConsultTeam={w.dreamTeamSettings.enabled && w.activeProject ? () => w.startDreamTeamDiscussion(w.activeProject!.name, "General consultation") : undefined}
        hasActiveProject={!!w.activeProject}
        isGenerating={w.isGenerating || w.isPlanning}
        isDarkMode={w.isDarkMode}
      />
      <SidePanels
        showFileExplorer={w.panels.showFileExplorer}
        showDatabasePanel={w.panels.showDatabasePanel}
        showAIInsights={w.panels.showAIInsights}
        showSelfTesting={w.panels.showSelfTesting}
        showSmartModel={w.panels.showSmartModel}
        showParallelExecution={w.panels.showParallelExecution}
        showIntelligenceDashboard={w.panels.showIntelligenceDashboard}
        showImageImport={w.panels.showImageImport}
        showHooksConfig={w.panels.showHooksConfig}
        showComponentLibrary={w.panels.showComponentLibrary}
        showVersionHistory={w.panels.showVersionHistory}
        showErrorRecovery={w.panels.showErrorRecovery}
        showShareDialog={w.panels.showShareDialog}
        setPanel={w.panels.setPanel}
        activeProjectId={w.activeProjectId}
        activeProject={w.activeProject}
        projects={w.projects as any}
        settings={w.settings}
        selectedFile={w.selectedFile}
        setSelectedFile={w.setSelectedFile}
        isGenerating={w.isGenerating}
        isPlanning={w.isPlanning}
        streamingCode={w.streamingCode}
        dreamTeamSettings={w.dreamTeamSettings}
        startDreamTeamDiscussion={w.startDreamTeamDiscussion}
        toast={w.toast}
        errors={w.appErrors}
        onFixError={w.handleFixError}
        onDismissError={w.handleDismissError}
        onDismissAllErrors={w.handleDismissAllErrors}
        isFixingError={w.isFixingError}
        onRestoreVersion={w.handleRestoreVersion}
        onUseComponentInPrompt={w.handleUseComponentInPrompt}
      />

      <GuidedPromptEnhancer
        currentPrompt={w.promptEnhancerInput}
        onEnhancePrompt={(enhanced) => {
          w.setPromptEnhancerInput(enhanced);
          w.panels.setPanel('showPromptEnhancer', false);
        }}
        onSelectTemplate={(template) => {
          w.handleIntelligentGenerate(template);
          w.panels.setPanel('showPromptEnhancer', false);
        }}
        isVisible={w.panels.showPromptEnhancer}
        onClose={() => w.panels.setPanel('showPromptEnhancer', false)}
      />
    </div>
  );
}
