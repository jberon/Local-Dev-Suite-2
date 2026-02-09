import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Eye, Minimize2, FileCode, RotateCcw, AlertTriangle, Save, Terminal, Search, ExternalLink, Loader2, Zap, Hammer, Square, FolderOpen, X } from "lucide-react";
import Editor from "@monaco-editor/react";
import { useToast } from "@/hooks/use-toast";
import { PublishingPanel } from "./publishing-panel";
import type { ConsoleLog } from "./console-panel";
import { TestPreview } from "./test-preview";
import { FileExplorer } from "./file-explorer";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { GeneratedFile, DataModel, ValidationResult, LLMSettings } from "@shared/schema";
import type { editor } from "monaco-editor";
import { useBundler } from "@/hooks/use-bundler";
import { useAutoHeal } from "@/hooks/use-auto-heal";
import { usePreviewTesting } from "@/hooks/use-preview-testing";
import { useEnvDetection } from "@/hooks/use-env-detection";
import { getErrorMessage } from "@/lib/errors";
import { PreviewToolbar } from "./preview/preview-toolbar";
import { PreviewIframe } from "./preview/preview-iframe";

export function getFileLanguage(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'ts':
    case 'tsx':
      return 'typescript';
    case 'js':
    case 'jsx':
      return 'javascript';
    case 'json':
      return 'json';
    case 'md':
      return 'markdown';
    case 'css':
      return 'css';
    case 'html':
      return 'html';
    default:
      return 'plaintext';
  }
}

interface CodeEditorPaneProps {
  generatedFiles: GeneratedFile[];
  selectedFile: GeneratedFile | null;
  handleSelectFile: (file: GeneratedFile) => void;
  handleCreateFile?: (path: string, content: string) => void;
  handleDeleteFile?: (path: string) => void;
  isGenerating: boolean;
  hasFileChanges: boolean;
  isFileSaving: boolean;
  handleSaveFile: () => void;
  editingFileContent: string | null;
  handleFileContentChange: (value: string | undefined) => void;
  fileEditorRef: React.MutableRefObject<editor.IStandaloneCodeEditor | null>;
}

function CodeEditorPane({
  generatedFiles,
  selectedFile,
  handleSelectFile,
  handleCreateFile,
  handleDeleteFile,
  isGenerating,
  hasFileChanges,
  isFileSaving,
  handleSaveFile,
  editingFileContent,
  handleFileContentChange,
  fileEditorRef,
}: CodeEditorPaneProps) {
  return (
    <div className="flex h-full">
      <FileExplorer
        files={generatedFiles}
        selectedFile={selectedFile}
        onSelectFile={handleSelectFile}
        onCreateFile={handleCreateFile}
        onDeleteFile={handleDeleteFile}
        isGenerating={isGenerating}
        className="w-64 border-r"
      />
      <div className="flex-1 flex flex-col">
        {selectedFile ? (
          <>
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b bg-muted/30">
              <div className="flex items-center gap-2 min-w-0">
                <FileCode className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="text-sm truncate">{selectedFile.path}</span>
                {hasFileChanges && (
                  <Badge variant="secondary" className="text-[10px] h-5">Modified</Badge>
                )}
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={handleSaveFile}
                disabled={!hasFileChanges || isFileSaving}
                className="gap-1"
                data-testid="button-save-file"
              >
                <Save className="h-3.5 w-3.5" />
                {isFileSaving ? "Saving..." : "Save"}
              </Button>
            </div>
            <div className="flex-1">
              <Editor
                height="100%"
                defaultLanguage={getFileLanguage(selectedFile.path)}
                value={editingFileContent ?? selectedFile.content}
                onChange={handleFileContentChange}
                onMount={(editor) => { fileEditorRef.current = editor; }}
                theme="vs-dark"
                options={{
                  readOnly: isGenerating,
                  minimap: { enabled: false },
                  fontSize: 13,
                  lineNumbers: "on",
                  scrollBeyondLastLine: false,
                  wordWrap: "on",
                  padding: { top: 16 },
                }}
              />
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center p-8">
            <FileCode className="h-8 w-8 text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">Select a file to view and edit</p>
          </div>
        )}
      </div>
    </div>
  );
}

interface PreviewPanelProps {
  code: string;
  isGenerating: boolean;
  onDownload: () => void;
  generatedFiles?: GeneratedFile[];
  projectName?: string;
  lastPrompt?: string;
  dataModel?: DataModel;
  validation?: ValidationResult;
  onRegenerate?: (prompt: string, dataModel?: DataModel) => void;
  projectId?: string;
  settings?: LLMSettings;
  onCodeUpdate?: (code: string) => void;
  onFilesUpdate?: () => void;
}

export function PreviewPanel({ 
  code, 
  isGenerating, 
  onDownload, 
  generatedFiles = [], 
  projectName = "My Project",
  lastPrompt,
  dataModel,
  validation,
  onRegenerate,
  projectId,
  settings,
  onCodeUpdate,
  onFilesUpdate,
}: PreviewPanelProps) {
  const [activeTab, setActiveTab] = useState<"preview" | "files" | "publish" | "console" | "search">("preview");
  const [copied, setCopied] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const safeGeneratedFiles = generatedFiles ?? [];
  const [selectedFile, setSelectedFile] = useState<GeneratedFile | null>(safeGeneratedFiles[0] || null);
  const [showRegenerateDialog, setShowRegenerateDialog] = useState(false);
  const [editedPrompt, setEditedPrompt] = useState("");
  const [localCode, setLocalCode] = useState(code);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleLog[]>([]);
  const [selectedCode, setSelectedCode] = useState("");
  const [selectionRange, setSelectionRange] = useState<{
    startLineNumber: number;
    startColumn: number;
    endLineNumber: number;
    endColumn: number;
  } | null>(null);
  const [showAssistant, setShowAssistant] = useState(false);
  const [showFeedback, setShowFeedback] = useState(true);
  const [showTestPreview, setShowTestPreview] = useState(false);
  const [editingFileContent, setEditingFileContent] = useState<string | null>(null);
  const [codeSearchQuery, setCodeSearchQuery] = useState("");
  const [codeSearchResults, setCodeSearchResults] = useState<Array<{ file: string; line: number; content: string; match: string }>>([]);
  const [isFileSaving, setIsFileSaving] = useState(false);
  const [hasFileChanges, setHasFileChanges] = useState(false);
  const [devToolsExpanded, setDevToolsExpanded] = useState(false);
  const [bundlerEnabled, setBundlerEnabled] = useState(true);
  const [localBuildStatus, setLocalBuildStatus] = useState<"idle" | "building" | "running" | "error">("idle");
  const [localBuildPort, setLocalBuildPort] = useState<number | null>(null);
  const [localBuildLogs, setLocalBuildLogs] = useState<string[]>([]);
  const [showLocalBuildLogs, setShowLocalBuildLogs] = useState(false);
  const [localBuildPath, setLocalBuildPath] = useState<string | null>(null);
  const [visualEditorEnabled, setVisualEditorEnabled] = useState(false);
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const fileEditorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const nonceRef = useRef<string>(crypto.randomUUID());
  const { toast } = useToast();

  const handleCreateFile = useCallback(async (path: string, content: string) => {
    if (!projectId) return;
    try {
      await apiRequest("POST", `/api/projects/${projectId}/files`, { path, content });
      await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      onFilesUpdate?.();
      toast({ title: "File Created", description: `Created ${path}` });
    } catch (error: unknown) {
      toast({ title: "Error", description: getErrorMessage(error) || "Failed to create file", variant: "destructive" });
    }
  }, [projectId, onFilesUpdate, toast]);

  const handleDeleteFile = useCallback(async (path: string) => {
    if (!projectId) return;
    try {
      await apiRequest("DELETE", `/api/projects/${projectId}/files`, { path });
      await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      onFilesUpdate?.();
      if (selectedFile?.path === path) {
        setSelectedFile(null);
        setEditingFileContent(null);
      }
      toast({ title: "File Deleted", description: `Deleted ${path}` });
    } catch (error: unknown) {
      toast({ title: "Error", description: getErrorMessage(error) || "Failed to delete file", variant: "destructive" });
    }
  }, [projectId, selectedFile, onFilesUpdate, toast]);

  const handleSaveFile = useCallback(async () => {
    if (!projectId || !selectedFile || editingFileContent === null) return;
    setIsFileSaving(true);
    try {
      await apiRequest("PATCH", `/api/projects/${projectId}/files`, { 
        path: selectedFile.path, 
        content: editingFileContent 
      });
      await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      onFilesUpdate?.();
      setSelectedFile({ ...selectedFile, content: editingFileContent });
      setHasFileChanges(false);
      toast({ title: "File Saved", description: `Saved ${selectedFile.path}` });
    } catch (error: unknown) {
      toast({ title: "Error", description: getErrorMessage(error) || "Failed to save file", variant: "destructive" });
    } finally {
      setIsFileSaving(false);
    }
  }, [projectId, selectedFile, editingFileContent, onFilesUpdate, toast]);

  const handleSelectFile = useCallback((file: GeneratedFile) => {
    setSelectedFile(file);
    setEditingFileContent(file.content);
    setHasFileChanges(false);
  }, []);

  const handleFileContentChange = useCallback((value: string | undefined) => {
    if (value !== undefined) {
      setEditingFileContent(value);
      setHasFileChanges(value !== selectedFile?.content);
    }
  }, [selectedFile]);

  useEffect(() => {
    if (selectedFile && generatedFiles.length > 0) {
      const updatedFile = generatedFiles.find(f => f.path === selectedFile.path);
      if (updatedFile && updatedFile.content !== selectedFile.content && !hasFileChanges) {
        setSelectedFile(updatedFile);
        setEditingFileContent(updatedFile.content);
      }
    }
  }, [generatedFiles, selectedFile, hasFileChanges]);

  const handleEditorMount = useCallback((editorInstance: editor.IStandaloneCodeEditor) => {
    editorRef.current = editorInstance;
    
    editorInstance.onDidChangeCursorSelection((e) => {
      const selection = editorInstance.getSelection();
      if (selection && !selection.isEmpty()) {
        const selected = editorInstance.getModel()?.getValueInRange(selection) || "";
        if (selected.trim().length > 10) {
          setSelectedCode(selected);
          setSelectionRange({
            startLineNumber: selection.startLineNumber,
            startColumn: selection.startColumn,
            endLineNumber: selection.endLineNumber,
            endColumn: selection.endColumn,
          });
          setShowAssistant(true);
        }
      }
    });
  }, []);

  useEffect(() => {
    const currentNonce = nonceRef.current;
    const handleMessage = (event: MessageEvent) => {
      const validOrigin = event.origin === window.location.origin || 
                          event.origin === "null" || 
                          event.origin === "";
      
      if (!validOrigin) return;
      
      if (event.data?.nonce !== currentNonce) return;
      
      if (event.data && event.data.type === "console" && typeof event.data.message === "string") {
        const log: ConsoleLog = {
          id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
          type: event.data.level || "log",
          message: event.data.message,
          timestamp: Date.now(),
        };
        setConsoleLogs((prev) => [...prev.slice(-99), log]);

        if (event.data.level === "error" && autoHealEnabledRef.current) {
          const lineMatch = event.data.message.match(/at line (\d+)/);
          reportAutoHealErrorRef.current({
            message: event.data.message,
            line: lineMatch ? parseInt(lineMatch[1], 10) : undefined,
            type: "runtime",
          });
        }
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  const clearConsole = useCallback(() => {
    setConsoleLogs([]);
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);
  
  const hasFullStackProject = safeGeneratedFiles.length > 0;
  
  const bundlerFiles = useMemo(() => {
    return safeGeneratedFiles.map(f => ({ path: f.path, content: f.content }));
  }, [safeGeneratedFiles]);
  
  const { 
    previewHtml: bundledPreviewHtml, 
    isCompiling, 
    errors: bundleErrors, 
    warnings: bundleWarnings,
    lastBundleTime,
    rebundle 
  } = useBundler({
    files: bundlerFiles,
    enabled: bundlerEnabled && hasFullStackProject && !isGenerating,
    nonce: nonceRef.current,
  });
  
  const hasRunnableMultiFileProject = hasFullStackProject && bundledPreviewHtml && !isCompiling && bundleErrors.length === 0;
  const canRegenerate = hasFullStackProject && onRegenerate && !isGenerating;

  const [autoHealEnabled, setAutoHealEnabled] = useState(true);
  const autoHealEnabledRef = useRef(autoHealEnabled);
  useEffect(() => { autoHealEnabledRef.current = autoHealEnabled; }, [autoHealEnabled]);

  const handleAutoHealCodeFixed = useCallback((fixedCode: string) => {
    setLocalCode(fixedCode);
    setIframeKey(k => k + 1);
    if (onCodeUpdate) onCodeUpdate(fixedCode);
    toast({
      title: "Auto-Healed",
      description: "Runtime errors were detected and fixed automatically.",
    });
  }, [onCodeUpdate, toast]);

  const reportAutoHealErrorRef = useRef<(err: { message: string; line?: number; type?: string }) => void>(() => {});

  const {
    isHealing,
    healCount,
    status: healStatus,
    qualityScore: healQualityScore,
    reportError: reportAutoHealError,
    resetHealCount,
    cancelHeal,
    canHeal,
  } = useAutoHeal({
    projectId,
    code: localCode,
    enabled: autoHealEnabled && !isGenerating && !!code,
    maxAutoHeals: 3,
    cooldownMs: 5000,
    settings: settings ? {
      endpoint: settings.endpoint,
      model: settings.builderModel || settings.model,
      temperature: settings.temperature,
    } : undefined,
    onCodeFixed: handleAutoHealCodeFixed,
    isGenerating,
  });

  useEffect(() => { reportAutoHealErrorRef.current = reportAutoHealError; }, [reportAutoHealError]);

  const {
    isRunning: isTestRunning,
    progress: testProgress,
    lastResult: lastTestResult,
    generateAndRun: generateAndRunTests,
  } = usePreviewTesting({ projectId });

  const handleRunTests = useCallback(() => {
    if (previewIframeRef.current && localCode) {
      generateAndRunTests(localCode, previewIframeRef.current);
    }
  }, [localCode, generateAndRunTests]);

  const { result: envResult, detect: detectEnv, dismiss: dismissEnv, hasEnvVars } = useEnvDetection(projectId ?? "");

  useEffect(() => {
    setShowFeedback(true);
  }, [lastPrompt, projectId]);
  
  useEffect(() => {
    if (!hasUnsavedChanges) {
      setLocalCode(code);
      if (code && code.length > 100) {
        detectEnv(code);
      }
    }
  }, [code, hasUnsavedChanges, detectEnv]);

  const saveCode = useCallback(async (newCode: string) => {
    if (!projectId || isGenerating) return;
    
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/projects/${projectId}/code`, {
        generatedCode: newCode,
      });
      setHasUnsavedChanges(false);
      if (onCodeUpdate) onCodeUpdate(newCode);
    } catch (error) {
      toast({
        title: "Save Failed",
        description: "Could not save your changes.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  }, [projectId, isGenerating, onCodeUpdate, toast]);

  const handleCodeChange = useCallback((value: string | undefined) => {
    const newCode = value || "";
    setLocalCode(newCode);
    setHasUnsavedChanges(true);
    
    setIframeKey((k) => k + 1);
    
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveTimeoutRef.current = setTimeout(() => {
      saveCode(newCode);
    }, 1500);
  }, [saveCode]);

  const handleManualSave = () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveCode(localCode);
  };
  
  if (hasFullStackProject && !selectedFile && safeGeneratedFiles.length > 0) {
    setSelectedFile(safeGeneratedFiles[0]);
  }

  const handleCopy = async () => {
    if (!code) return;
    await navigator.clipboard.writeText(code);
    setCopied(true);
    toast({
      title: "Copied to clipboard",
      description: "The code has been copied to your clipboard.",
    });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRefresh = useCallback(() => {
    setIframeKey((k) => k + 1);
    if (hasFullStackProject && bundlerEnabled) {
      rebundle();
    }
  }, [hasFullStackProject, bundlerEnabled, rebundle]);

  const handleLocalBuild = useCallback(async () => {
    if (!projectId) {
      toast({ title: "Error", description: "No project selected", variant: "destructive" });
      return;
    }
    
    setLocalBuildStatus("building");
    setLocalBuildLogs(["Starting local build..."]);
    setShowLocalBuildLogs(true);
    
    try {
      const eventSource = new EventSource(`/api/local-build/${projectId}/build-stream`);
      
      eventSource.addEventListener("log", (e) => {
        const data = JSON.parse(e.data);
        setLocalBuildLogs((prev) => [...prev, data.message]);
      });
      
      eventSource.addEventListener("status", (e) => {
        const data = JSON.parse(e.data);
        if (data.status === "running") {
          setLocalBuildStatus("running");
        } else if (data.status === "error") {
          setLocalBuildStatus("error");
        }
      });
      
      eventSource.addEventListener("ready", (e) => {
        const data = JSON.parse(e.data);
        setLocalBuildPort(data.port);
        setLocalBuildStatus("running");
        toast({ 
          title: "Local Build Ready!", 
          description: `App running at localhost:${data.port}` 
        });
      });
      
      eventSource.addEventListener("complete", (e) => {
        const data = JSON.parse(e.data);
        setLocalBuildPort(data.port);
        setLocalBuildPath(data.projectPath);
        setLocalBuildStatus("running");
        eventSource.close();
      });
      
      eventSource.addEventListener("error", (e) => {
        try {
          const data = JSON.parse((e as any).data);
          setLocalBuildLogs((prev) => [...prev, `Error: ${data.message}`]);
        } catch {
          setLocalBuildLogs((prev) => [...prev, "Build failed"]);
        }
        setLocalBuildStatus("error");
        eventSource.close();
      });
      
      eventSource.onerror = () => {
        setLocalBuildStatus("error");
        eventSource.close();
      };
    } catch (error: unknown) {
      setLocalBuildStatus("error");
      setLocalBuildLogs((prev) => [...prev, `Error: ${getErrorMessage(error)}`]);
      toast({ title: "Build Failed", description: getErrorMessage(error), variant: "destructive" });
    }
  }, [projectId, toast]);

  const handleStopLocalBuild = useCallback(async () => {
    if (!projectId) return;
    
    try {
      await apiRequest("POST", `/api/local-build/${projectId}/stop-build`);
      setLocalBuildStatus("idle");
      setLocalBuildPort(null);
      setLocalBuildLogs((prev) => [...prev, "Build stopped"]);
      toast({ title: "Build Stopped" });
    } catch (error: unknown) {
      toast({ title: "Error", description: getErrorMessage(error), variant: "destructive" });
    }
  }, [projectId, toast]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'r' && activeTab === 'preview' && (code || hasFullStackProject)) {
        e.preventDefault();
        handleRefresh();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, code, hasFullStackProject, handleRefresh]);

  const handleOpenRegenerate = () => {
    setEditedPrompt(lastPrompt || projectName);
    setShowRegenerateDialog(true);
  };

  const handleRegenerate = () => {
    if (onRegenerate && editedPrompt.trim()) {
      onRegenerate(editedPrompt.trim(), dataModel);
      setShowRegenerateDialog(false);
    }
  };

  const previewBlobUrlRef = useRef<string>("");

  useEffect(() => {
    return () => {
      if (previewBlobUrlRef.current) {
        URL.revokeObjectURL(previewBlobUrlRef.current);
        previewBlobUrlRef.current = "";
      }
    };
  }, []);

  const previewDataUrl = useMemo(() => {
    if (previewBlobUrlRef.current) {
      URL.revokeObjectURL(previewBlobUrlRef.current);
      previewBlobUrlRef.current = "";
    }
    if (!localCode) return "";
    
    const nonce = nonceRef.current;
    const consoleInterceptor = `
    (function() {
      const NONCE = '${nonce}';
      const originalConsole = {
        log: console.log,
        warn: console.warn,
        error: console.error,
        info: console.info
      };
      
      function sendToParent(level, args) {
        try {
          const message = args.map(arg => {
            if (typeof arg === 'object') {
              try { return JSON.stringify(arg, null, 2); }
              catch { return String(arg); }
            }
            return String(arg);
          }).join(' ');
          window.parent.postMessage({ type: 'console', level, message, nonce: NONCE }, '*');
        } catch(e) { originalConsole.warn('Preview panel postMessage error:', e); }
      }
      
      console.log = function(...args) { sendToParent('log', args); originalConsole.log.apply(console, args); };
      console.warn = function(...args) { sendToParent('warn', args); originalConsole.warn.apply(console, args); };
      console.error = function(...args) { sendToParent('error', args); originalConsole.error.apply(console, args); };
      console.info = function(...args) { sendToParent('info', args); originalConsole.info.apply(console, args); };
      
      window.onerror = function(message, source, lineno, colno, error) {
        sendToParent('error', [message + ' at line ' + lineno + (error && error.stack ? '\\nStack: ' + error.stack : '')]);
        return false;
      };
      window.addEventListener('unhandledrejection', function(e) {
        var reason = e.reason;
        var msg = reason instanceof Error ? reason.message : String(reason);
        var stack = reason instanceof Error ? reason.stack : '';
        sendToParent('error', ['Unhandled Promise Rejection: ' + msg + (stack ? '\\nStack: ' + stack : '')]);
      });
      window.__testErrors = [];
      var origError = console.error;
      var trackErrors = function() {
        var args = Array.prototype.slice.call(arguments);
        window.__testErrors.push(args.map(String).join(' '));
        origError.apply(console, args);
      };
      console.error = trackErrors;
      window.addEventListener('message', function(e) {
        if (e.data && e.data.type === 'run-test' && e.data.script) {
          try {
            var fn = new Function(e.data.script);
            fn();
          } catch(err) {
            window.parent.postMessage({
              type: 'test-result',
              scenarioId: e.data.scenarioId || '',
              passed: false,
              errors: ['Test execution error: ' + (err.message || err)],
              details: []
            }, '*');
          }
        }
      });
    })();
    `;
    
    const processCodeForPreview = (rawCode: string): string => {
      let processed = rawCode;
      processed = processed.replace(/^\s*import\s+.*from\s+['"][^'"]+['"];?\s*$/gm, '');
      processed = processed.replace(/^\s*import\s+['"][^'"]+['"];?\s*$/gm, '');
      processed = processed.replace(/^\s*(?:const|let|var)\s+\w+\s*=\s*require\s*\([^)]+\)\s*;?\s*$/gm, '');
      processed = processed.replace(/^\s*export\s+default\s+(\w+);?\s*$/gm, '');
      processed = processed.replace(/^\s*export\s+default\s+function\s+/gm, 'function ');
      processed = processed.replace(/^\s*export\s+default\s+class\s+/gm, 'class ');
      processed = processed.replace(/^\s*export\s+(?:const|function|class|let|var)\s+/gm, (match) => match.replace('export ', ''));
      
      processed = processed.replace(/^\s*(?:const|let|var)\s+\w+\s*=\s*ReactDOM\s*\.\s*createRoot\s*\([^)]*\)\s*;?\s*$/gm, '');
      processed = processed.replace(/^\s*\w+\s*\.\s*render\s*\(\s*<[^>]+\/?\s*>\s*\)\s*;?\s*$/gm, '');
      processed = processed.replace(/ReactDOM\s*\.\s*createRoot\s*\([^)]*\)\s*\.\s*render\s*\([^)]*\)\s*;?/g, '');
      processed = processed.replace(/ReactDOM\s*\.\s*render\s*\([^)]*\)\s*;?/g, '');
      
      const appMatch = processed.match(/(?:function|const)\s+([A-Z][a-zA-Z0-9]*)\b/);
      const componentName = appMatch ? appMatch[1] : null;
      if (componentName) {
        processed += `\n\nconst root = ReactDOM.createRoot(document.getElementById('root'));\nroot.render(React.createElement(${componentName}));`;
      }
      
      return processed;
    };

    const previewCode = processCodeForPreview(localCode);
    
    const wrappedCode = `
const { useState, useEffect, useRef, useCallback, useMemo, useReducer, useContext, createContext, Fragment, memo, forwardRef, useId, lazy, Suspense, useLayoutEffect, useTransition, useDeferredValue } = React;

try {
${previewCode}
} catch (err) {
  console.error('App Error:', err.message || err);
  const root = document.getElementById('root');
  if (root) {
    root.innerHTML = '<div style="padding: 20px; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; color: #991b1b;"><h3 style="margin: 0 0 8px 0;">Error in Generated Code</h3><pre style="margin: 0; white-space: pre-wrap; font-size: 14px;">' + (err.message || err) + '</pre></div>';
  }
}
`;

    const safeCode = wrappedCode.replace(/<\/script>/gi, '<\\/script>');
    const safeConsole = consoleInterceptor.replace(/<\/script>/gi, '<\\/script>');
    
    const htmlDoc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script>${safeConsole}</script>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://unpkg.com/react@18/umd/react.development.js"></script>
  <script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/recharts@2.10.3/umd/Recharts.min.js"></script>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 16px; background: white; }
    * { box-sizing: border-box; }
    .error-display { padding: 20px; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; color: #991b1b; }
    .error-display h3 { margin: 0 0 8px 0; }
    .error-display pre { margin: 0; white-space: pre-wrap; font-size: 14px; }
  </style>
</head>
<body>
  <div id="root"></div>
  <script type="text/babel">${safeCode}</script>
  <script>
    window.addEventListener('error', function(e) {
      if (e.message && (e.message.includes('Babel') || e.message.includes('SyntaxError'))) {
        var root = document.getElementById('root');
        if (root && !root.innerHTML.trim()) {
          root.innerHTML = '<div class="error-display"><h3>Syntax Error in Generated Code</h3><pre>' + e.message + '</pre></div>';
        }
      }
    });
  </script>
</body>
</html>`;
    const blob = new Blob([htmlDoc], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    previewBlobUrlRef.current = url;
    return url;
  }, [localCode]);

  const isEmpty = !localCode && !isGenerating && !hasFullStackProject;

  return (
    <div className={`flex flex-col h-full bg-card border-l ${isFullscreen ? "fixed inset-0 z-50 bg-background" : ""}`}>
      {isFullscreen && (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setIsFullscreen(false)}
          className="absolute top-4 right-4 z-50 gap-2 shadow-lg"
          data-testid="button-exit-fullscreen"
        >
          <Minimize2 className="h-4 w-4" />
          Exit Fullscreen
        </Button>
      )}
      <PreviewToolbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        hasFullStackProject={hasFullStackProject}
        generatedFiles={generatedFiles}
        devToolsExpanded={devToolsExpanded}
        setDevToolsExpanded={setDevToolsExpanded}
        consoleLogs={consoleLogs}
        isGenerating={isGenerating}
        isCompiling={isCompiling}
        bundleErrors={bundleErrors}
        bundledPreviewHtml={bundledPreviewHtml}
        safeGeneratedFiles={safeGeneratedFiles}
        code={code}
        copied={copied}
        isFullscreen={isFullscreen}
        setIsFullscreen={setIsFullscreen}
        visualEditorEnabled={visualEditorEnabled}
        setVisualEditorEnabled={setVisualEditorEnabled}
        handleRefresh={handleRefresh}
        setShowTestPreview={setShowTestPreview}
        localBuildStatus={localBuildStatus}
        localBuildPort={localBuildPort}
        handleLocalBuild={handleLocalBuild}
        handleStopLocalBuild={handleStopLocalBuild}
        showLocalBuildLogs={showLocalBuildLogs}
        setShowLocalBuildLogs={setShowLocalBuildLogs}
        projectId={projectId}
        handleCopy={handleCopy}
        canRegenerate={!!canRegenerate}
        handleOpenRegenerate={handleOpenRegenerate}
        onDownload={onDownload}
        autoHealEnabled={autoHealEnabled}
        setAutoHealEnabled={setAutoHealEnabled}
        isHealing={isHealing}
        healCount={healCount}
        onRunTests={handleRunTests}
        isTestRunning={isTestRunning}
        testProgress={testProgress}
        lastTestResult={lastTestResult}
      />

      <div className="flex-1 overflow-hidden">
        {isEmpty ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-8">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Eye className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="font-medium mb-2">No Preview Yet</h3>
            <p className="text-sm text-muted-foreground max-w-xs">
              Describe what you want to build in the chat, and your app will appear here.
            </p>
          </div>
        ) : (
          <>
            {activeTab === "preview" ? (
              <div className="h-full flex flex-col bg-white dark:bg-background transition-opacity duration-300 relative">
                {isHealing && (
                  <div className="absolute top-2 right-2 z-40 flex items-center gap-2 bg-card/95 backdrop-blur-sm border rounded-md px-3 py-1.5 shadow-sm" data-testid="status-auto-heal">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-orange-500" />
                    <span className="text-xs text-muted-foreground">{healStatus || "Auto-healing..."}</span>
                    <Button size="icon" variant="ghost" className="h-5 w-5" onClick={cancelHeal} data-testid="button-cancel-heal">
                      <Square className="h-3 w-3" />
                    </Button>
                  </div>
                )}
                {!isHealing && healCount > 0 && healStatus && !healStatus.startsWith("Waiting") && (
                  <div className="absolute top-2 right-2 z-40 flex items-center gap-2 bg-card/95 backdrop-blur-sm border rounded-md px-3 py-1.5 shadow-sm" data-testid="status-heal-result">
                    <Zap className={`h-3.5 w-3.5 ${healStatus.includes("failed") || healStatus.includes("Error") ? "text-amber-500" : "text-green-500"}`} />
                    <span className="text-xs text-muted-foreground">{healStatus} ({healCount}/3)</span>
                    {healQualityScore !== null && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">{healQualityScore}%</Badge>
                    )}
                    <Button size="icon" variant="ghost" className="h-5 w-5" onClick={resetHealCount} data-testid="button-dismiss-heal-result">
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                )}
                {hasEnvVars && envResult && (
                  <div className="absolute top-2 left-2 right-2 z-30 bg-amber-50 dark:bg-amber-950/80 border border-amber-200 dark:border-amber-800 rounded-md px-3 py-2 shadow-sm" data-testid="banner-env-vars">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span className="text-xs font-medium text-amber-800 dark:text-amber-200 truncate">
                          {envResult.variables.length} environment variable{envResult.variables.length > 1 ? "s" : ""} needed
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-5 w-5"
                          onClick={() => {
                            toast({
                              title: "Environment Variables Required",
                              description: envResult.variables.map(v => `${v.name}: ${v.description}`).join("\n"),
                            });
                          }}
                          data-testid="button-env-details"
                        >
                          <Search className="h-3 w-3" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-5 w-5" onClick={dismissEnv} data-testid="button-dismiss-env">
                          <Square className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {envResult.variables.slice(0, 4).map(v => (
                        <Badge key={v.name} variant="outline" className="text-[10px] px-1.5 py-0 bg-amber-100 dark:bg-amber-900/50 border-amber-300 dark:border-amber-700">
                          {v.name}
                        </Badge>
                      ))}
                      {envResult.variables.length > 4 && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                          +{envResult.variables.length - 4} more
                        </Badge>
                      )}
                    </div>
                  </div>
                )}
                <PreviewIframe
                  code={code}
                  localCode={localCode}
                  isGenerating={isGenerating}
                  hasFullStackProject={hasFullStackProject}
                  iframeKey={iframeKey}
                  previewIframeRef={previewIframeRef}
                  previewDataUrl={previewDataUrl}
                  isFullscreen={isFullscreen}
                  setIsFullscreen={setIsFullscreen}
                  visualEditorEnabled={visualEditorEnabled}
                  setVisualEditorEnabled={setVisualEditorEnabled}
                  projectId={projectId}
                  setLocalCode={setLocalCode}
                  setHasUnsavedChanges={setHasUnsavedChanges}
                  saveCode={saveCode}
                  isCompiling={isCompiling}
                  bundleErrors={bundleErrors}
                  bundledPreviewHtml={bundledPreviewHtml}
                  bundleWarnings={bundleWarnings}
                  lastBundleTime={lastBundleTime}
                  rebundle={rebundle}
                  safeGeneratedFiles={safeGeneratedFiles}
                  validation={validation}
                  toast={toast}
                />
              </div>
            ) : activeTab === "files" ? (
              <CodeEditorPane
                generatedFiles={generatedFiles}
                selectedFile={selectedFile}
                handleSelectFile={handleSelectFile}
                handleCreateFile={projectId ? handleCreateFile : undefined}
                handleDeleteFile={projectId ? handleDeleteFile : undefined}
                isGenerating={isGenerating}
                hasFileChanges={hasFileChanges}
                isFileSaving={isFileSaving}
                handleSaveFile={handleSaveFile}
                editingFileContent={editingFileContent}
                handleFileContentChange={handleFileContentChange}
                fileEditorRef={fileEditorRef}
              />
            ) : activeTab === "search" ? (
              <div className="h-full flex flex-col">
                <div className="p-4 border-b">
                  <div className="flex items-center gap-2">
                    <Search className="h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search in all files..."
                      value={codeSearchQuery}
                      onChange={(e) => {
                        const query = e.target.value;
                        setCodeSearchQuery(query);
                        if (query.length >= 2) {
                          const results: Array<{ file: string; line: number; content: string; match: string }> = [];
                          generatedFiles.forEach(file => {
                            const lines = file.content.split('\n');
                            lines.forEach((line, index) => {
                              if (line.toLowerCase().includes(query.toLowerCase())) {
                                results.push({
                                  file: file.path,
                                  line: index + 1,
                                  content: line.trim(),
                                  match: query,
                                });
                              }
                            });
                          });
                          setCodeSearchResults(results);
                        } else {
                          setCodeSearchResults([]);
                        }
                      }}
                      className="flex-1"
                      data-testid="input-code-search"
                    />
                    {codeSearchResults.length > 0 && (
                      <Badge variant="secondary">{codeSearchResults.length} results</Badge>
                    )}
                  </div>
                </div>
                <ScrollArea className="flex-1">
                  {codeSearchResults.length > 0 ? (
                    <div className="divide-y">
                      {codeSearchResults.map((result, i) => (
                        <div
                          key={i}
                          className="p-3 hover-elevate cursor-pointer"
                          onClick={() => {
                            const file = generatedFiles.find(f => f.path === result.file);
                            if (file) {
                              setSelectedFile(file);
                              setEditingFileContent(file.content);
                              setActiveTab("files");
                            }
                          }}
                          data-testid={`search-result-${i}`}
                        >
                          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                            <FileCode className="h-3 w-3" />
                            <span className="font-medium">{result.file}</span>
                            <span>Line {result.line}</span>
                          </div>
                          <pre className="text-sm font-mono truncate">{result.content}</pre>
                        </div>
                      ))}
                    </div>
                  ) : codeSearchQuery.length >= 2 ? (
                    <div className="flex items-center justify-center h-48 text-muted-foreground">
                      No results found for "{codeSearchQuery}"
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                      <Search className="h-8 w-8 mb-2" />
                      <p className="text-sm">Enter at least 2 characters to search</p>
                    </div>
                  )}
                </ScrollArea>
              </div>
            ) : activeTab === "console" ? (
              <div className="h-full flex flex-col">
                <div className="p-4 border-b flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Terminal className="h-4 w-4" />
                    <span className="font-medium">Console Output</span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setConsoleLogs([])}
                    data-testid="button-clear-console"
                  >
                    Clear
                  </Button>
                </div>
                <ScrollArea className="flex-1 bg-muted/30">
                  {consoleLogs.length > 0 ? (
                    <div className="p-2 font-mono text-xs space-y-1">
                      {consoleLogs.map((log, i) => (
                        <div
                          key={i}
                          className={`px-2 py-1 rounded ${
                            log.type === 'error' ? 'bg-red-500/10 text-red-500' :
                            log.type === 'warn' ? 'bg-yellow-500/10 text-yellow-600' :
                            log.type === 'info' ? 'bg-blue-500/10 text-blue-500' :
                            'text-foreground'
                          }`}
                        >
                          <span className="text-muted-foreground mr-2">[{log.timestamp}]</span>
                          {log.message}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                      <Terminal className="h-8 w-8 mb-2" />
                      <p className="text-sm">No console output yet</p>
                      <p className="text-xs">Run your app to see logs here</p>
                    </div>
                  )}
                </ScrollArea>
              </div>
            ) : activeTab === "publish" ? (
              <PublishingPanel
                projectId={projectId ? parseInt(projectId) : 0}
                projectName={projectName}
                generatedFiles={generatedFiles}
                isFullStack={hasFullStackProject}
              />
            ) : null}
          </>
        )}
      </div>

      <Dialog open={showRegenerateDialog} onOpenChange={setShowRegenerateDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Regenerate Project</DialogTitle>
            <DialogDescription>
              Edit the prompt and regenerate your project with the same data model.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Textarea
              value={editedPrompt}
              onChange={(e) => setEditedPrompt(e.target.value)}
              placeholder="Describe what you want to build..."
              className="min-h-[120px]"
              data-testid="input-regenerate-prompt"
            />
            {dataModel && (
              <p className="text-xs text-muted-foreground mt-2">
                Will regenerate with {dataModel.entities.length} data {dataModel.entities.length === 1 ? 'entity' : 'entities'}: {dataModel.entities.map(e => e.name).join(', ')}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRegenerateDialog(false)} data-testid="button-cancel-regenerate">
              Cancel
            </Button>
            <Button onClick={handleRegenerate} disabled={!editedPrompt.trim()} data-testid="button-confirm-regenerate">
              <RotateCcw className="h-4 w-4 mr-2" />
              Regenerate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TestPreview
        code={code || generatedFiles.map(f => f.content).join('\n')}
        isVisible={showTestPreview}
        onClose={() => setShowTestPreview(false)}
        projectName={projectName}
      />

      <Dialog open={showLocalBuildLogs} onOpenChange={setShowLocalBuildLogs}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Terminal className="h-5 w-5" />
              Local Build
              {localBuildStatus === "running" && localBuildPort && (
                <Badge variant="secondary" className="ml-2 gap-1 text-green-600">
                  <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                  Running on :{localBuildPort}
                </Badge>
              )}
              {localBuildStatus === "building" && (
                <Badge variant="secondary" className="ml-2 gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Building...
                </Badge>
              )}
              {localBuildStatus === "error" && (
                <Badge variant="destructive" className="ml-2">Error</Badge>
              )}
            </DialogTitle>
            <DialogDescription>
              {localBuildPath && (
                <span className="flex items-center gap-1 font-mono text-xs">
                  <FolderOpen className="h-3 w-3" />
                  {localBuildPath}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="h-[400px] w-full rounded border bg-black p-4">
            <pre className="text-xs text-green-400 font-mono whitespace-pre-wrap">
              {localBuildLogs.join("\n") || "No logs yet..."}
            </pre>
          </ScrollArea>
          <DialogFooter className="gap-2">
            {localBuildStatus === "running" && localBuildPort && (
              <Button
                variant="outline"
                onClick={() => window.open(`http://localhost:${localBuildPort}`, "_blank")}
                className="gap-1"
              >
                <ExternalLink className="h-4 w-4" />
                Open localhost:{localBuildPort}
              </Button>
            )}
            {localBuildStatus === "running" && (
              <Button variant="destructive" onClick={handleStopLocalBuild} className="gap-1">
                <Square className="h-4 w-4" />
                Stop
              </Button>
            )}
            {localBuildStatus !== "building" && localBuildStatus !== "running" && (
              <Button onClick={handleLocalBuild} className="gap-1">
                <Hammer className="h-4 w-4" />
                Start Build
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
