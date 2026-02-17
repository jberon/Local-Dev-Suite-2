import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ArrowLeft,
  Send,
  Shield,
  Check,
  X,
  RotateCcw,
  Loader2,
  FileCode,
  Plus,
  Minus,
  AlertTriangle,
  History,
  ShieldCheck,
  Wrench,
  FolderOpen,
  File,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { LLMSettings } from "@shared/schema";

interface DiffChange {
  filePath: string;
  diff: string;
  linesAdded: number;
  linesRemoved: number;
}

interface Proposal {
  id: string;
  explanation: string;
  timestamp: number;
  changes: DiffChange[];
}

interface SnapshotInfo {
  id: string;
  timestamp: number;
  description: string;
}

type MessageRole = "user" | "assistant" | "system";

interface Message {
  id: string;
  role: MessageRole;
  content: string;
  proposal?: Proposal;
  timestamp: number;
}

interface FileTreeNode {
  name: string;
  path: string;
  isDir: boolean;
  children: FileTreeNode[];
}

const SETTINGS_KEY = "localforge-llm-settings";

function getStoredSettings(): LLMSettings {
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (stored) return JSON.parse(stored);
  } catch { /* ignore */ }
  return {
    endpoint: "http://localhost:1234/v1",
    model: "",
    temperature: 0.3,
    useDualModels: false,
    plannerModel: "",
    plannerTemperature: 0.3,
    builderModel: "",
    builderTemperature: 0.7,
    webSearchEnabled: false,
    serperApiKey: "",
    productionMode: true,
  };
}

function buildFileTree(files: string[]): FileTreeNode[] {
  const root: FileTreeNode[] = [];
  const dirMap = new Map<string, FileTreeNode>();

  for (const filePath of files.sort()) {
    const parts = filePath.split("/");
    let currentChildren = root;
    let currentPath = "";

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      const isLast = i === parts.length - 1;

      if (isLast) {
        currentChildren.push({
          name: part,
          path: filePath,
          isDir: false,
          children: [],
        });
      } else {
        let dirNode = dirMap.get(currentPath);
        if (!dirNode) {
          dirNode = {
            name: part,
            path: currentPath,
            isDir: true,
            children: [],
          };
          dirMap.set(currentPath, dirNode);
          currentChildren.push(dirNode);
        }
        currentChildren = dirNode.children;
      }
    }
  }

  return root;
}

function FileTreeItem({
  node,
  depth,
  index,
  onFileClick,
  selectedFile,
}: {
  node: FileTreeNode;
  depth: number;
  index: number;
  onFileClick: (path: string) => void;
  selectedFile: string | null;
}) {
  const [expanded, setExpanded] = useState(depth < 1);

  if (node.isDir) {
    return (
      <div>
        <button
          className={`w-full flex items-center gap-1.5 px-2 py-1 text-left text-sm hover-elevate rounded-md`}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
          onClick={() => setExpanded(!expanded)}
          data-testid={`folder-toggle-${node.path.replace(/[\/\.]/g, "-")}`}
        >
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          )}
          <FolderOpen className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <span className="truncate text-muted-foreground font-medium">{node.name}</span>
        </button>
        {expanded && node.children.map((child, i) => (
          <FileTreeItem
            key={child.path}
            node={child}
            depth={depth + 1}
            index={index + i}
            onFileClick={onFileClick}
            selectedFile={selectedFile}
          />
        ))}
      </div>
    );
  }

  const isSelected = selectedFile === node.path;

  return (
    <button
      className={`w-full flex items-center gap-1.5 px-2 py-1 text-left text-sm rounded-md ${
        isSelected ? "bg-primary/10 text-primary" : "hover-elevate"
      }`}
      style={{ paddingLeft: `${depth * 12 + 8}px` }}
      onClick={() => onFileClick(node.path)}
      data-testid={`file-item-${node.path.replace(/[\/\.]/g, "-")}`}
    >
      <File className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">{node.name}</span>
    </button>
  );
}

function DiffViewer({ diff, filePath }: { diff: string; filePath: string }) {
  const lines = diff.split("\n");
  return (
    <div className="rounded-md border overflow-hidden" data-testid={`diff-viewer-${filePath}`}>
      <div className="flex items-center gap-2 px-3 py-2 bg-muted/50 border-b">
        <FileCode className="w-4 h-4 text-muted-foreground" />
        <span className="text-sm font-mono">{filePath}</span>
      </div>
      <ScrollArea className="max-h-64">
        <pre className="text-xs font-mono p-3 leading-5">
          {lines.map((line, i) => {
            let className = "text-muted-foreground";
            if (line.startsWith("+ ")) className = "text-green-600 dark:text-green-400";
            else if (line.startsWith("- ")) className = "text-red-600 dark:text-red-400";
            return (
              <div key={i} className={className}>
                {line || "\u00A0"}
              </div>
            );
          })}
        </pre>
      </ScrollArea>
    </div>
  );
}

function ProposalCard({
  proposal,
  onApprove,
  onReject,
  isApplying,
}: {
  proposal: Proposal;
  onApprove: () => void;
  onReject: () => void;
  isApplying: boolean;
}) {
  const totalAdded = proposal.changes.reduce((s, c) => s + c.linesAdded, 0);
  const totalRemoved = proposal.changes.reduce((s, c) => s + c.linesRemoved, 0);

  return (
    <div className="space-y-3" data-testid="proposal-card">
      <div className="flex items-center gap-2 flex-wrap">
        <Badge variant="secondary">
          {proposal.changes.length} {proposal.changes.length === 1 ? "file" : "files"}
        </Badge>
        <Badge variant="secondary" className="text-green-600 dark:text-green-400">
          <Plus className="w-3 h-3 mr-1" />
          {totalAdded}
        </Badge>
        <Badge variant="secondary" className="text-red-600 dark:text-red-400">
          <Minus className="w-3 h-3 mr-1" />
          {totalRemoved}
        </Badge>
      </div>

      <p className="text-sm">{proposal.explanation}</p>

      <div className="space-y-2">
        {proposal.changes.map((change) => (
          <DiffViewer key={change.filePath} diff={change.diff} filePath={change.filePath} />
        ))}
      </div>

      <div className="flex items-center gap-2">
        <Button onClick={onApprove} disabled={isApplying} data-testid="button-approve-changes">
          {isApplying ? (
            <Loader2 className="w-4 h-4 animate-spin mr-2" />
          ) : (
            <Check className="w-4 h-4 mr-2" />
          )}
          Apply Changes
        </Button>
        <Button variant="outline" onClick={onReject} disabled={isApplying} data-testid="button-reject-changes">
          <X className="w-4 h-4 mr-2" />
          Reject
        </Button>
      </div>
    </div>
  );
}

function SnapshotList({
  snapshots,
  onRestore,
  isRestoring,
}: {
  snapshots: SnapshotInfo[];
  onRestore: (id: string) => void;
  isRestoring: boolean;
}) {
  if (snapshots.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4 text-center" data-testid="text-no-snapshots">
        No snapshots yet. Snapshots are created automatically before every change.
      </p>
    );
  }

  return (
    <div className="space-y-2" data-testid="snapshot-list">
      {snapshots.map((snap) => (
        <Card key={snap.id} className="p-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">{snap.description}</p>
              <p className="text-xs text-muted-foreground">
                {new Date(snap.timestamp).toLocaleString()}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onRestore(snap.id)}
              disabled={isRestoring}
              data-testid={`button-restore-${snap.id}`}
            >
              <RotateCcw className="w-3 h-3 mr-1" />
              Restore
            </Button>
          </div>
        </Card>
      ))}
    </div>
  );
}

export default function PlatformEditorPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "system",
      content:
        "Welcome to the Platform Editor. Describe what you want to change about LocalForge, and I'll propose the code modifications. You'll review a diff before anything is applied, and a snapshot is saved automatically so you can always roll back.",
      timestamp: Date.now(),
    },
  ]);
  const [input, setInput] = useState("");
  const [showSnapshots, setShowSnapshots] = useState(false);
  const [showFileBrowser, setShowFileBrowser] = useState(false);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [filePreviewError, setFilePreviewError] = useState<string | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [expandPreview, setExpandPreview] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const { data: protectedData } = useQuery<{ protected: string[] }>({
    queryKey: ["/api/self-edit/protected"],
  });

  const { data: snapshotsData, refetch: refetchSnapshots } = useQuery<{ snapshots: SnapshotInfo[] }>({
    queryKey: ["/api/self-edit/snapshots"],
  });

  const { data: filesData, isLoading: isLoadingFiles } = useQuery<{ files: string[] }>({
    queryKey: ["/api/self-edit/files"],
    enabled: showFileBrowser,
  });

  const fileTree = useMemo(() => {
    if (!filesData?.files) return [];
    return buildFileTree(filesData.files);
  }, [filesData?.files]);

  const fileCount = filesData?.files?.length || 0;

  const handleFileClick = useCallback(async (filePath: string) => {
    setSelectedFile(filePath);
    setFilePreview(null);
    setFilePreviewError(null);
    setIsLoadingFile(true);
    setExpandPreview(false);

    try {
      const res = await apiRequest("POST", "/api/self-edit/read-file", { filePath });
      const data = await res.json() as { filePath: string; content: string };
      setFilePreview(data.content);
    } catch (err) {
      setFilePreviewError(err instanceof Error ? err.message : "Failed to load file");
    } finally {
      setIsLoadingFile(false);
    }
  }, []);

  const handleClearFile = useCallback(() => {
    setSelectedFile(null);
    setFilePreview(null);
    setFilePreviewError(null);
    setExpandPreview(false);
  }, []);

  const proposeMutation = useMutation({
    mutationFn: async ({ prompt, targetFiles }: { prompt: string; targetFiles?: string[] }) => {
      const settings = getStoredSettings();
      const res = await apiRequest("POST", "/api/self-edit/propose", { prompt, settings, targetFiles });
      return res.json() as Promise<Proposal>;
    },
    onSuccess: (proposal) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: "Here are the proposed changes:",
          proposal,
          timestamp: Date.now(),
        },
      ]);
    },
    onError: (error) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: "assistant",
          content: `I couldn't generate changes: ${error.message}`,
          timestamp: Date.now(),
        },
      ]);
    },
  });

  const applyMutation = useMutation({
    mutationFn: async (proposalId: string) => {
      const res = await apiRequest("POST", "/api/self-edit/apply", { proposalId });
      return res.json() as Promise<{
        applied: number;
        errors: string[];
        snapshotId: string;
        bootTestPassed: boolean;
        rolledBack: boolean;
        bootError?: string;
      }>;
    },
    onSuccess: (result) => {
      refetchSnapshots();

      if (result.rolledBack) {
        setMessages((prev) => [
          ...prev,
          {
            id: `result-${Date.now()}`,
            role: "system",
            content: `Applied ${result.applied} file(s), but the boot test failed: ${result.bootError || "unknown error"}. Changes were automatically rolled back to keep the app running.`,
            timestamp: Date.now(),
          },
        ]);
        toast({ title: "Auto-rolled back", description: "Boot test failed. Changes were reverted.", variant: "destructive" });
      } else if (result.bootTestPassed) {
        setMessages((prev) => [
          ...prev,
          {
            id: `result-${Date.now()}`,
            role: "system",
            content: `Successfully applied ${result.applied} file(s) and the boot test passed. A snapshot was saved (${result.snapshotId}) so you can roll back if needed.${result.errors.length ? ` Warnings: ${result.errors.join(", ")}` : ""}`,
            timestamp: Date.now(),
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `result-${Date.now()}`,
            role: "system",
            content: `Applied ${result.applied} file(s).${result.errors.length ? ` Errors: ${result.errors.join(", ")}` : ""} Snapshot: ${result.snapshotId}`,
            timestamp: Date.now(),
          },
        ]);
      }
    },
    onError: (error) => {
      toast({ title: "Failed to apply", description: error.message, variant: "destructive" });
    },
  });

  const discardMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/self-edit/discard", {});
    },
    onSuccess: () => {
      setMessages((prev) => [
        ...prev,
        {
          id: `discard-${Date.now()}`,
          role: "system",
          content: "Changes rejected. No files were modified.",
          timestamp: Date.now(),
        },
      ]);
    },
  });

  const restoreMutation = useMutation({
    mutationFn: async (snapshotId: string) => {
      const res = await apiRequest("POST", "/api/self-edit/restore", { snapshotId });
      return res.json() as Promise<{ restored: number; errors: string[] }>;
    },
    onSuccess: (result) => {
      refetchSnapshots();
      setMessages((prev) => [
        ...prev,
        {
          id: `restore-${Date.now()}`,
          role: "system",
          content: `Restored ${result.restored} file(s).${result.errors.length ? ` Errors: ${result.errors.join(", ")}` : ""}`,
          timestamp: Date.now(),
        },
      ]);
      toast({ title: "Snapshot restored", description: `${result.restored} file(s) restored` });
    },
    onError: (error) => {
      toast({ title: "Restore failed", description: error.message, variant: "destructive" });
    },
  });


  const handleSend = useCallback(() => {
    const trimmed = input.trim();
    if (!trimmed || proposeMutation.isPending) return;

    setMessages((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, role: "user", content: trimmed, timestamp: Date.now() },
    ]);
    setInput("");

    const targetFiles = selectedFile ? [selectedFile] : undefined;
    proposeMutation.mutate({ prompt: trimmed, targetFiles });
  }, [input, proposeMutation, selectedFile]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  return (
    <div className="flex flex-col h-screen bg-background" data-testid="page-platform-editor">
      <header className="flex items-center gap-3 px-4 py-3 border-b shrink-0">
        <Button
          size="icon"
          variant="ghost"
          onClick={() => navigate("/")}
          data-testid="button-back"
        >
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Wrench className="w-5 h-5 text-muted-foreground shrink-0" />
          <h1 className="text-lg font-semibold truncate">Platform Editor</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={showFileBrowser ? "default" : "outline"}
            onClick={() => setShowFileBrowser(!showFileBrowser)}
            data-testid="button-toggle-files"
          >
            <FolderOpen className="w-4 h-4 mr-1" />
            Browse Files
            {fileCount > 0 && (
              <Badge variant="secondary" className="ml-1.5 text-xs px-1.5 py-0 no-default-hover-elevate no-default-active-elevate">
                {fileCount}
              </Badge>
            )}
          </Button>
          <Button
            size="sm"
            variant={showSnapshots ? "default" : "outline"}
            onClick={() => setShowSnapshots(!showSnapshots)}
            data-testid="button-toggle-snapshots"
          >
            <History className="w-4 h-4 mr-1" />
            Snapshots
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate("/settings")}
            data-testid="button-settings"
          >
            Settings
          </Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {showFileBrowser && (
          <div className="w-72 border-r shrink-0 flex flex-col bg-muted/20" data-testid="panel-file-browser">
            <div className="px-4 py-3 border-b">
              <h2 className="text-sm font-semibold">File Browser</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Click a file to select it for editing</p>
            </div>
            <ScrollArea className="flex-1">
              <div className="p-2">
                {isLoadingFiles ? (
                  <div className="flex items-center justify-center py-4 gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">Loading files...</span>
                  </div>
                ) : fileTree.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">No editable files found.</p>
                ) : (
                  fileTree.map((node, i) => (
                    <FileTreeItem
                      key={node.path}
                      node={node}
                      depth={0}
                      index={i}
                      onFileClick={handleFileClick}
                      selectedFile={selectedFile}
                    />
                  ))
                )}
              </div>
            </ScrollArea>

            {(isLoadingFile || filePreview !== null || filePreviewError) && (
              <div className="border-t">
                <div className="px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground truncate">
                    {selectedFile?.split("/").pop() || "Preview"}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleClearFile}
                    className="h-6 px-2 text-xs"
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
                {isLoadingFile && (
                  <div className="px-3 pb-3 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Loading...</span>
                  </div>
                )}
                {filePreviewError && (
                  <div className="px-3 pb-3">
                    <p className="text-xs text-red-600 dark:text-red-400">{filePreviewError}</p>
                  </div>
                )}
                {filePreview !== null && !isLoadingFile && (
                  <div data-testid="text-file-preview">
                    <ScrollArea className={expandPreview ? "max-h-[400px]" : "max-h-[200px]"}>
                      <pre className="text-xs font-mono p-3 leading-5 text-muted-foreground whitespace-pre-wrap break-all">
                        {filePreview}
                      </pre>
                    </ScrollArea>
                    <div className="px-3 pb-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setExpandPreview(!expandPreview)}
                        className="h-6 px-2 text-xs w-full"
                      >
                        {expandPreview ? "Show less" : "Show more"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col flex-1 min-w-0">
          <ScrollArea className="flex-1 p-4">
            <div className="max-w-3xl mx-auto space-y-4 pb-4">
              {messages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] ${
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground rounded-2xl rounded-br-sm px-4 py-2"
                        : msg.role === "system"
                          ? "bg-muted/50 rounded-lg px-4 py-2 border"
                          : "bg-card rounded-2xl rounded-bl-sm px-4 py-3 border"
                    }`}
                    data-testid={`message-${msg.role}-${msg.id}`}
                  >
                    {msg.role === "system" && (
                      <div className="flex items-center gap-1.5 mb-1">
                        {msg.content.includes("Boot test passed") ? (
                          <ShieldCheck className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                        ) : msg.content.includes("warning") || msg.content.includes("error") ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-yellow-600 dark:text-yellow-400" />
                        ) : (
                          <Shield className="w-3.5 h-3.5 text-muted-foreground" />
                        )}
                        <span className="text-xs font-medium text-muted-foreground">System</span>
                      </div>
                    )}
                    <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                    {msg.proposal && (
                      <div className="mt-3">
                        <ProposalCard
                          proposal={msg.proposal}
                          onApprove={() => applyMutation.mutate(msg.proposal!.id)}
                          onReject={() => discardMutation.mutate()}
                          isApplying={applyMutation.isPending}
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {proposeMutation.isPending && (
                <div className="flex justify-start">
                  <div className="bg-card rounded-2xl rounded-bl-sm px-4 py-3 border">
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Analyzing and generating changes...</span>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          <div className="border-t p-4 shrink-0">
            {selectedFile && (
              <div className="max-w-3xl mx-auto mb-2">
                <Badge variant="secondary" className="gap-1" data-testid="text-selected-file">
                  <File className="w-3 h-3" />
                  {selectedFile.split("/").pop()}
                  <button
                    onClick={handleClearFile}
                    className="ml-1 rounded-full hover-elevate"
                    data-testid="button-clear-file"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              </div>
            )}
            <div className="max-w-3xl mx-auto flex gap-2">
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={selectedFile ? `Edit ${selectedFile.split("/").pop()}: describe what to change...` : "Describe what you want to change..."}
                className="min-h-[44px] max-h-32 resize-none flex-1"
                rows={1}
                disabled={proposeMutation.isPending}
                data-testid="input-prompt"
              />
              <Button
                size="icon"
                onClick={handleSend}
                disabled={!input.trim() || proposeMutation.isPending}
                data-testid="button-send"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
            <div className="max-w-3xl mx-auto mt-2 flex items-center gap-1.5">
              <Shield className="w-3 h-3 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">
                {protectedData?.protected.length || 0} core files protected from modification
              </span>
            </div>
          </div>
        </div>

        {showSnapshots && (
          <div className="w-80 border-l shrink-0 flex flex-col bg-muted/20">
            <div className="px-4 py-3 border-b">
              <h2 className="text-sm font-semibold">Snapshots</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Roll back to a previous state</p>
            </div>
            <ScrollArea className="flex-1 p-3">
              <SnapshotList
                snapshots={snapshotsData?.snapshots || []}
                onRestore={(id) => restoreMutation.mutate(id)}
                isRestoring={restoreMutation.isPending}
              />
            </ScrollArea>
          </div>
        )}
      </div>
    </div>
  );
}
