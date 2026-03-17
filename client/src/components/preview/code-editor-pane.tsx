import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileCode, Save } from "lucide-react";
import Editor from "@monaco-editor/react";
import { FileExplorer } from "../file-explorer";
import type { GeneratedFile } from "@shared/schema";
import type { editor } from "monaco-editor";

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

export interface CodeEditorPaneProps {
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
  targetLine?: number | null;
  onTargetLineHandled?: () => void;
  projectId?: string;
  handleUpsertFile?: (path: string, content: string) => void;
}

export function CodeEditorPane({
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
  targetLine,
  onTargetLineHandled,
  projectId,
  handleUpsertFile,
}: CodeEditorPaneProps) {
  useEffect(() => {
    if (targetLine && fileEditorRef.current) {
      const ed = fileEditorRef.current;
      ed.revealLineInCenter(targetLine);
      ed.setPosition({ lineNumber: targetLine, column: 1 });
      ed.focus();
      onTargetLineHandled?.();
    }
  }, [targetLine, fileEditorRef, onTargetLineHandled]);

  return (
    <div className="flex h-full">
      <FileExplorer
        files={generatedFiles}
        selectedFile={selectedFile}
        onSelectFile={handleSelectFile}
        onCreateFile={handleCreateFile}
        onDeleteFile={handleDeleteFile}
        onUpsertFile={handleUpsertFile}
        isGenerating={isGenerating}
        className="w-64 border-r"
        projectId={projectId}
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
