import { useState, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  GitBranch,
  Save,
  RotateCcw,
  GitCompare,
  Clock,
  FileCode,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { VersionCompareDialog } from "./version-compare-dialog";

export interface ProjectVersion {
  id: string;
  name: string;
  description: string;
  timestamp: number;
  code: string;
  files: Array<{ path: string; content: string }>;
  prompt: string;
}

interface VersionHistoryPanelProps {
  projectId: string;
  currentCode: string;
  currentFiles: Array<{ path: string; content: string }>;
  lastPrompt: string;
  onRestore: (code: string, files: Array<{ path: string; content: string }>) => void;
  isGenerating: boolean;
}

function getStorageKey(projectId: string) {
  return `localforge-project-versions-${projectId}`;
}

function loadVersions(projectId: string): ProjectVersion[] {
  try {
    const stored = localStorage.getItem(getStorageKey(projectId));
    if (stored) return JSON.parse(stored);
  } catch { /* ignore */ }
  return [];
}

function saveVersions(projectId: string, versions: ProjectVersion[]) {
  try {
    localStorage.setItem(getStorageKey(projectId), JSON.stringify(versions));
  } catch { /* ignore full storage */ }
}

export function VersionHistoryPanel({
  projectId,
  currentCode,
  currentFiles,
  lastPrompt,
  onRestore,
  isGenerating,
}: VersionHistoryPanelProps) {
  const [versions, setVersions] = useState<ProjectVersion[]>(() => loadVersions(projectId));
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveDescription, setSaveDescription] = useState("");
  const [expandedVersionId, setExpandedVersionId] = useState<string | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareInitialId, setCompareInitialId] = useState<string | undefined>(undefined);

  useEffect(() => {
    setVersions(loadVersions(projectId));
  }, [projectId]);

  const handleSaveVersion = useCallback(() => {
    if (!saveName.trim()) return;

    const newVersion: ProjectVersion = {
      id: crypto.randomUUID(),
      name: saveName.trim(),
      description: saveDescription.trim(),
      timestamp: Date.now(),
      code: currentCode,
      files: currentFiles,
      prompt: lastPrompt,
    };

    const updated = [newVersion, ...versions];
    setVersions(updated);
    saveVersions(projectId, updated);
    setSaveName("");
    setSaveDescription("");
    setShowSaveForm(false);
  }, [saveName, saveDescription, currentCode, currentFiles, lastPrompt, versions, projectId]);

  const handleDeleteVersion = useCallback((id: string) => {
    const updated = versions.filter((v) => v.id !== id);
    setVersions(updated);
    saveVersions(projectId, updated);
  }, [versions, projectId]);

  const handleRestore = useCallback((version: ProjectVersion) => {
    onRestore(version.code, version.files);
  }, [onRestore]);

  const handleCompare = useCallback((versionId: string) => {
    setCompareInitialId(versionId);
    setCompareOpen(true);
  }, []);

  const toggleExpanded = useCallback((id: string) => {
    setExpandedVersionId((prev) => (prev === id ? null : id));
  }, []);

  const sortedVersions = versions;

  return (
    <div className="flex flex-col h-full" data-testid="panel-version-history">
      <div className="px-4 py-3 border-b flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <GitBranch className="w-4 h-4 text-muted-foreground shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold" data-testid="text-version-history-title">Version History</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {versions.length} {versions.length === 1 ? "version" : "versions"} saved
            </p>
          </div>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setShowSaveForm(!showSaveForm)}
          disabled={isGenerating}
          data-testid="button-save-version"
        >
          <Plus className="w-3.5 h-3.5 mr-1" />
          Save Version
        </Button>
      </div>

      {showSaveForm && (
        <div className="px-4 py-3 border-b space-y-2" data-testid="form-save-version">
          <Input
            placeholder="Version name (e.g. v1.0 - Initial layout)"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            data-testid="input-version-name"
          />
          <Textarea
            placeholder="Description (optional)"
            value={saveDescription}
            onChange={(e) => setSaveDescription(e.target.value)}
            className="resize-none text-sm"
            rows={2}
            data-testid="input-version-description"
          />
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={handleSaveVersion}
              disabled={!saveName.trim()}
              data-testid="button-confirm-save-version"
            >
              <Save className="w-3.5 h-3.5 mr-1" />
              Save
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setShowSaveForm(false);
                setSaveName("");
                setSaveDescription("");
              }}
              data-testid="button-cancel-save-version"
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      <ScrollArea className="flex-1">
        <div className="p-3 space-y-2">
          {sortedVersions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center" data-testid="text-no-versions">
              <GitBranch className="w-8 h-8 text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">No versions saved yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Save a version to create a restore point
              </p>
            </div>
          ) : (
            sortedVersions.map((version) => {
              const isExpanded = expandedVersionId === version.id;
              return (
                <Card
                  key={version.id}
                  className="p-3 hover-elevate"
                  data-testid={`card-version-${version.id}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      className="flex-1 min-w-0 text-left"
                      onClick={() => toggleExpanded(version.id)}
                      data-testid={`button-toggle-version-${version.id}`}
                    >
                      <div className="flex items-center gap-1.5">
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        )}
                        <span className="text-sm font-medium truncate" data-testid={`text-version-name-${version.id}`}>
                          {version.name}
                        </span>
                      </div>
                      {version.description && (
                        <p className="text-xs text-muted-foreground mt-1 ml-5 line-clamp-2" data-testid={`text-version-desc-${version.id}`}>
                          {version.description}
                        </p>
                      )}
                      <div className="flex items-center gap-2 mt-1.5 ml-5 flex-wrap">
                        <span className="flex items-center gap-1 text-xs text-muted-foreground" data-testid={`text-version-time-${version.id}`}>
                          <Clock className="w-3 h-3" />
                          {formatDistanceToNow(version.timestamp, { addSuffix: true })}
                        </span>
                        <Badge variant="secondary" className="text-xs">
                          <FileCode className="w-3 h-3 mr-1" />
                          {version.files.length} {version.files.length === 1 ? "file" : "files"}
                        </Badge>
                      </div>
                    </button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDeleteVersion(version.id)}
                      data-testid={`button-delete-version-${version.id}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t space-y-2" data-testid={`section-version-details-${version.id}`}>
                      {version.files.length > 0 && (
                        <div className="space-y-1">
                          {version.files.map((file) => (
                            <div
                              key={file.path}
                              className="flex items-center gap-1.5 text-xs text-muted-foreground"
                              data-testid={`text-version-file-${version.id}-${file.path.replace(/[\/\.]/g, "-")}`}
                            >
                              <FileCode className="w-3 h-3 shrink-0" />
                              <span className="truncate font-mono">{file.path}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {version.prompt && (
                        <p className="text-xs text-muted-foreground italic line-clamp-2" data-testid={`text-version-prompt-${version.id}`}>
                          Prompt: {version.prompt}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-2 mt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleRestore(version)}
                      disabled={isGenerating}
                      data-testid={`button-restore-version-${version.id}`}
                    >
                      <RotateCcw className="w-3 h-3 mr-1" />
                      Restore
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleCompare(version.id)}
                      disabled={versions.length < 2}
                      data-testid={`button-compare-version-${version.id}`}
                    >
                      <GitCompare className="w-3 h-3 mr-1" />
                      Compare
                    </Button>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </ScrollArea>

      <VersionCompareDialog
        open={compareOpen}
        onOpenChange={setCompareOpen}
        versions={versions}
        initialVersionId={compareInitialId}
      />
    </div>
  );
}
