import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Eye, Copy, Check, RefreshCw, Maximize2, Minimize2, FolderTree, Download, Play, Terminal, Search, Package, Wrench, ChevronDown, ExternalLink, Loader2, Zap, Hammer, Square, RotateCcw, MousePointer2, AlertTriangle, ShieldCheck, Beaker } from "lucide-react";
import type { ConsoleLog } from "../console-panel";
import type { GeneratedFile } from "@shared/schema";
import { SnapshotTimeline } from "../snapshot-timeline";

export interface PreviewToolbarProps {
  activeTab: "preview" | "files" | "publish" | "console" | "search" | "e2e";
  setActiveTab: (tab: "preview" | "files" | "publish" | "console" | "search" | "e2e") => void;
  hasFullStackProject: boolean;
  generatedFiles: GeneratedFile[];
  devToolsExpanded: boolean;
  setDevToolsExpanded: (v: boolean) => void;
  consoleLogs: ConsoleLog[];
  isGenerating: boolean;
  isCompiling: boolean;
  bundleErrors: string[];
  bundledPreviewHtml: string | null;
  safeGeneratedFiles: GeneratedFile[];
  code: string;
  copied: boolean;
  isFullscreen: boolean;
  setIsFullscreen: (v: boolean) => void;
  visualEditorEnabled: boolean;
  setVisualEditorEnabled: (v: boolean) => void;
  handleRefresh: () => void;
  setShowTestPreview: (v: boolean) => void;
  localBuildStatus: "idle" | "writing" | "installing" | "building" | "running" | "error" | "stopped";
  localBuildPort: number | null;
  handleLocalBuild: () => void;
  handleStopLocalBuild: () => void;
  showLocalBuildLogs: boolean;
  setShowLocalBuildLogs: (v: boolean) => void;
  projectId?: string;
  handleCopy: () => void;
  canRegenerate: boolean;
  handleOpenRegenerate: () => void;
  onDownload: () => void;
  autoHealEnabled: boolean;
  setAutoHealEnabled: (v: boolean) => void;
  isHealing: boolean;
  healCount: number;
  onRunTests?: () => void;
  isTestRunning?: boolean;
  testProgress?: { current: number; total: number; scenarioName: string };
  lastTestResult?: { totalPassed: number; totalFailed: number } | null;
  onVerify?: () => void;
  isVerifying?: boolean;
  previewMode?: "live-server" | "quick-preview";
  setPreviewMode?: (mode: "live-server" | "quick-preview") => void;
  devServerUrl?: string | null;
}

export function PreviewToolbar({
  activeTab,
  setActiveTab,
  hasFullStackProject,
  generatedFiles,
  devToolsExpanded,
  setDevToolsExpanded,
  consoleLogs,
  isGenerating,
  isCompiling,
  bundleErrors,
  bundledPreviewHtml,
  safeGeneratedFiles,
  code,
  copied,
  isFullscreen,
  setIsFullscreen,
  visualEditorEnabled,
  setVisualEditorEnabled,
  handleRefresh,
  setShowTestPreview,
  localBuildStatus,
  localBuildPort,
  handleLocalBuild,
  handleStopLocalBuild,
  showLocalBuildLogs,
  setShowLocalBuildLogs,
  projectId,
  handleCopy,
  canRegenerate,
  handleOpenRegenerate,
  onDownload,
  autoHealEnabled,
  setAutoHealEnabled,
  isHealing,
  healCount,
  onRunTests,
  isTestRunning,
  testProgress,
  lastTestResult,
  onVerify,
  isVerifying,
  previewMode,
  setPreviewMode,
  devServerUrl,
}: PreviewToolbarProps) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-b min-w-0">
      <div className="flex items-center gap-3 min-w-0 flex-shrink overflow-x-auto">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "preview" | "files" | "publish" | "console" | "search" | "e2e")}>
          <TabsList className="h-9">
            <TabsTrigger value="preview" className="text-sm gap-1.5" data-testid="tab-preview">
              <Eye className="h-4 w-4" />
              Preview
            </TabsTrigger>
            {hasFullStackProject && (
              <>
                <TabsTrigger value="files" className="text-sm gap-1.5" data-testid="tab-files">
                  <FolderTree className="h-4 w-4" />
                  Files
                  <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{generatedFiles.length}</Badge>
                </TabsTrigger>
                <TabsTrigger value="publish" className="text-sm gap-1.5" data-testid="tab-publish">
                  <Package className="h-4 w-4" />
                  Publish
                </TabsTrigger>
                <div className="relative flex items-center">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDevToolsExpanded(!devToolsExpanded);
                    }}
                    className="text-sm gap-1.5 text-muted-foreground"
                    data-testid="button-dev-tools-toggle"
                  >
                    <Wrench className="h-4 w-4" />
                    Dev
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${devToolsExpanded ? 'rotate-180' : ''}`} />
                  </Button>
                  {devToolsExpanded && (
                    <div className="flex items-center ml-1 animate-in fade-in slide-in-from-left-2 duration-200">
                      <TabsTrigger value="search" className="text-sm gap-1.5" data-testid="tab-search">
                        <Search className="h-4 w-4" />
                        Search
                      </TabsTrigger>
                      <TabsTrigger value="console" className="text-sm gap-1.5" data-testid="tab-console">
                        <Terminal className="h-4 w-4" />
                        Console
                        {consoleLogs.length > 0 && (
                          <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{consoleLogs.length}</Badge>
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="e2e" className="text-sm gap-1.5" data-testid="tab-e2e">
                        <Beaker className="h-4 w-4" />
                        E2E
                      </TabsTrigger>
                    </div>
                  )}
                </div>
              </>
            )}
          </TabsList>
        </Tabs>
        {isGenerating && (
          <div className="flex items-center gap-2 px-2 py-1 bg-primary/10 rounded-full animate-in fade-in duration-300">
            <div className="flex gap-0.5">
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
            <span className="text-sm font-medium text-primary">Building your app...</span>
          </div>
        )}
        {!isGenerating && hasFullStackProject && (
          <div className="flex items-center gap-2">
            {isCompiling ? (
              <Badge variant="secondary" className="gap-1.5 text-xs animate-pulse" data-testid="badge-compiling">
                <Loader2 className="h-3 w-3 animate-spin" />
                Compiling...
              </Badge>
            ) : bundleErrors.length > 0 ? (
              <Badge variant="destructive" className="gap-1.5 text-xs" data-testid="badge-build-error">
                <AlertTriangle className="h-3 w-3" />
                Build failed
              </Badge>
            ) : bundledPreviewHtml ? (
              <Badge variant="outline" className="gap-1.5 text-xs border-green-500/50 text-green-600 dark:text-green-400" data-testid="badge-build-success">
                <Check className="h-3 w-3" />
                {safeGeneratedFiles.length} files
              </Badge>
            ) : null}
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        {activeTab === "preview" && (code || hasFullStackProject) && (
          <>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setVisualEditorEnabled(!visualEditorEnabled)}
              className={`toggle-elevate ${visualEditorEnabled ? "toggle-elevated text-primary" : ""}`}
              data-testid="button-visual-editor"
              title="Visual Editor - Click to edit elements"
            >
              <MousePointer2 className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={handleRefresh}
              data-testid="button-refresh-preview"
              title="Refresh preview (⌘R / Ctrl+R)"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant={autoHealEnabled ? "default" : "ghost"}
              onClick={() => setAutoHealEnabled(!autoHealEnabled)}
              title={autoHealEnabled ? "Auto-heal ON - click to disable" : "Auto-heal OFF - click to enable"}
              data-testid="button-toggle-auto-heal"
              className={isHealing ? "animate-pulse" : ""}
            >
              <Zap className={`h-4 w-4 ${autoHealEnabled ? "" : "text-muted-foreground"}`} />
            </Button>
            <Button
              size="icon"
              variant={isTestRunning ? "default" : "ghost"}
              onClick={onRunTests || (() => setShowTestPreview(true))}
              disabled={isTestRunning || !code}
              title={isTestRunning
                ? `Testing: ${testProgress?.scenarioName || ""} (${testProgress?.current}/${testProgress?.total})`
                : lastTestResult
                  ? `Last run: ${lastTestResult.totalPassed} passed, ${lastTestResult.totalFailed} failed`
                  : "Run Self-Tests"
              }
              data-testid="button-test-preview"
              className={isTestRunning ? "animate-pulse" : ""}
            >
              {isTestRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            </Button>
            {onVerify && (
              <Button
                size="icon"
                variant={isVerifying ? "default" : "ghost"}
                onClick={onVerify}
                disabled={isVerifying || isGenerating || (!code && !hasFullStackProject)}
                title={isVerifying ? "Verifying..." : "Verify & Fix"}
                data-testid="button-verify-fix"
                className={isVerifying ? "animate-pulse" : ""}
              >
                {isVerifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              </Button>
            )}
            {hasFullStackProject && projectId && (
              <>
                {devServerUrl && setPreviewMode && (
                  <div className="flex items-center border rounded-md overflow-hidden" data-testid="preview-mode-toggle">
                    <Button
                      size="sm"
                      variant={previewMode === "live-server" ? "default" : "ghost"}
                      onClick={() => setPreviewMode("live-server")}
                      className="gap-1 rounded-none h-7 text-xs px-2"
                      title="Live dev server preview"
                      data-testid="button-mode-live-server"
                    >
                      <div className="h-1.5 w-1.5 rounded-full bg-green-500" />
                      Live
                    </Button>
                    <Button
                      size="sm"
                      variant={previewMode === "quick-preview" ? "default" : "ghost"}
                      onClick={() => setPreviewMode("quick-preview")}
                      className="gap-1 rounded-none h-7 text-xs px-2"
                      title="Quick in-browser preview"
                      data-testid="button-mode-quick-preview"
                    >
                      <Zap className="h-3 w-3" />
                      Quick
                    </Button>
                  </div>
                )}
                {localBuildStatus === "running" && localBuildPort && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => window.open(`http://localhost:${localBuildPort}`, "_blank")}
                    className="gap-1 text-green-600 border-green-600"
                    title={`Open localhost:${localBuildPort}`}
                    data-testid="button-open-local-build"
                  >
                    <ExternalLink className="h-3 w-3" />
                    :{localBuildPort}
                  </Button>
                )}
                {!["running", "writing", "installing", "building"].includes(localBuildStatus) && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleLocalBuild}
                    className="gap-1"
                    title="Build & run locally with npm (supports all packages)"
                    data-testid="button-local-build"
                  >
                    <Hammer className="h-3 w-3" />
                    Build
                  </Button>
                )}
                {["writing", "installing", "building"].includes(localBuildStatus) && (
                  <Badge variant="secondary" className="gap-1.5 text-xs animate-pulse">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    {localBuildStatus === "writing" ? "Writing..." : localBuildStatus === "installing" ? "Installing..." : "Building..."}
                  </Badge>
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setShowLocalBuildLogs(!showLocalBuildLogs)}
                  title="Build logs"
                  data-testid="button-build-logs"
                >
                  <Terminal className="h-4 w-4" />
                </Button>
              </>
            )}
          </>
        )}
        {(code || hasFullStackProject) && (
          <>
            {code && (
              <>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleCopy}
                  data-testid="button-copy-code"
                >
                  {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  data-testid="button-fullscreen"
                >
                  {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </Button>
              </>
            )}
            {canRegenerate && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleOpenRegenerate}
                className="gap-1.5"
                data-testid="button-regenerate"
                title="Regenerate project"
              >
                <RotateCcw className="h-4 w-4" />
                <span className="hidden sm:inline">Regenerate</span>
              </Button>
            )}
            <Button
              size="sm"
              variant="default"
              onClick={onDownload}
              className="gap-1.5"
              data-testid="button-download"
              title="Download project"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Download</span>
            </Button>
            {projectId && (
              <>
                <SnapshotTimeline projectId={projectId} />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.open(`/preview/${projectId}`, "_blank")}
                  className="gap-1.5"
                  data-testid="button-open-browser"
                  title="View in Browser"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span className="hidden md:inline">View in Browser</span>
                </Button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
