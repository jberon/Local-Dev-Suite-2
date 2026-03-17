import { useState, useCallback, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Upload,
  Plus,
  Trash2,
  FileCode,
  FolderUp,
  Loader2,
  ArrowRight,
  File,
  X,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ImportFile {
  id: string;
  path: string;
  content: string;
}

interface CodeImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImportComplete: (projectId: string) => void;
}

function detectProjectType(files: ImportFile[]): string {
  const paths = files.map(f => f.path.toLowerCase());
  const hasPackageJson = paths.some(p => p === "package.json");
  const hasTsx = paths.some(p => p.endsWith(".tsx") || p.endsWith(".jsx"));
  const hasHtml = paths.some(p => p.endsWith(".html"));
  const hasPy = paths.some(p => p.endsWith(".py"));
  const hasGo = paths.some(p => p.endsWith(".go"));

  if (hasTsx && hasPackageJson) return "React";
  if (hasTsx) return "React";
  if (hasPackageJson) return "Node.js";
  if (hasHtml) return "HTML/CSS/JS";
  if (hasPy) return "Python";
  if (hasGo) return "Go";
  return "Unknown";
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 9);
}

export function CodeImportDialog({ open, onOpenChange, onImportComplete }: CodeImportDialogProps) {
  const [projectName, setProjectName] = useState("");
  const [files, setFiles] = useState<ImportFile[]>([
    { id: generateId(), path: "", content: "" },
  ]);
  const [activeFileId, setActiveFileId] = useState<string>(files[0].id);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const importMutation = useMutation({
    mutationFn: async (data: { name: string; files: { path: string; content: string }[] }) => {
      const res = await apiRequest("POST", "/api/projects/import", data);
      return res.json();
    },
    onSuccess: (project: { id: string; name: string }) => {
      toast({ title: "Project imported", description: `${project.name} created with ${files.length} files` });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      onImportComplete(project.id);
      resetForm();
      onOpenChange(false);
    },
    onError: (err: Error) => {
      toast({ title: "Import failed", description: err.message, variant: "destructive" });
    },
  });

  const resetForm = () => {
    setProjectName("");
    const newFile = { id: generateId(), path: "", content: "" };
    setFiles([newFile]);
    setActiveFileId(newFile.id);
  };

  const addFile = () => {
    const newFile: ImportFile = { id: generateId(), path: "", content: "" };
    setFiles(prev => [...prev, newFile]);
    setActiveFileId(newFile.id);
  };

  const removeFile = (id: string) => {
    setFiles(prev => {
      const next = prev.filter(f => f.id !== id);
      if (next.length === 0) {
        const newFile = { id: generateId(), path: "", content: "" };
        setActiveFileId(newFile.id);
        return [newFile];
      }
      if (activeFileId === id) {
        setActiveFileId(next[0].id);
      }
      return next;
    });
  };

  const updateFile = (id: string, updates: Partial<ImportFile>) => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, ...updates } : f));
  };

  const processFileEntries = useCallback(async (entries: FileSystemEntry[]) => {
    const newFiles: ImportFile[] = [];

    async function readEntry(entry: FileSystemEntry, basePath: string) {
      if (entry.isFile) {
        const fileEntry = entry as FileSystemFileEntry;
        const file = await new Promise<globalThis.File>((resolve, reject) => {
          fileEntry.file(resolve, reject);
        });
        const content = await file.text();
        const fullPath = basePath ? `${basePath}/${entry.name}` : entry.name;
        if (!fullPath.includes("node_modules") && !fullPath.startsWith(".git/")) {
          newFiles.push({ id: generateId(), path: fullPath, content });
        }
      } else if (entry.isDirectory) {
        const dirEntry = entry as FileSystemDirectoryEntry;
        const reader = dirEntry.createReader();
        const subEntries = await new Promise<FileSystemEntry[]>((resolve, reject) => {
          reader.readEntries(resolve, reject);
        });
        const dirPath = basePath ? `${basePath}/${entry.name}` : entry.name;
        for (const sub of subEntries) {
          await readEntry(sub, dirPath);
        }
      }
    }

    for (const entry of entries) {
      await readEntry(entry, "");
    }

    return newFiles;
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const items = e.dataTransfer.items;
    if (!items) return;

    const entries: FileSystemEntry[] = [];
    for (let i = 0; i < items.length; i++) {
      const entry = items[i].webkitGetAsEntry();
      if (entry) entries.push(entry);
    }

    if (entries.length > 0) {
      const newFiles = await processFileEntries(entries);
      if (newFiles.length > 0) {
        setFiles(prev => {
          const hasOnlyEmpty = prev.length === 1 && !prev[0].path && !prev[0].content;
          const merged = hasOnlyEmpty ? newFiles : [...prev, ...newFiles];
          setActiveFileId(merged[0].id);
          return merged;
        });

        if (!projectName && newFiles.length > 0) {
          const firstPath = newFiles[0].path;
          const topFolder = firstPath.includes("/") ? firstPath.split("/")[0] : "Imported Project";
          setProjectName(topFolder);
        }

        toast({ title: `${newFiles.length} files added`, description: "Files loaded from drag and drop" });
      }
    }
  }, [processFileEntries, projectName, toast]);

  const handleFileInput = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList) return;

    const newFiles: ImportFile[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const path = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      if (path.includes("node_modules") || path.startsWith(".git/")) continue;
      const content = await file.text();
      newFiles.push({ id: generateId(), path, content });
    }

    if (newFiles.length > 0) {
      setFiles(prev => {
        const hasOnlyEmpty = prev.length === 1 && !prev[0].path && !prev[0].content;
        const merged = hasOnlyEmpty ? newFiles : [...prev, ...newFiles];
        setActiveFileId(merged[0].id);
        return merged;
      });

      if (!projectName) {
        const firstPath = newFiles[0].path;
        const topFolder = firstPath.includes("/") ? firstPath.split("/")[0] : "Imported Project";
        setProjectName(topFolder);
      }

      toast({ title: `${newFiles.length} files added` });
    }
    e.target.value = "";
  }, [projectName, toast]);

  const handleSubmit = () => {
    const validFiles = files.filter(f => f.path.trim() && f.content.trim());
    if (!projectName.trim()) {
      toast({ title: "Project name required", variant: "destructive" });
      return;
    }
    if (validFiles.length === 0) {
      toast({ title: "Add at least one file with a path and content", variant: "destructive" });
      return;
    }
    importMutation.mutate({
      name: projectName.trim(),
      files: validFiles.map(f => ({ path: f.path.trim(), content: f.content })),
    });
  };

  const activeFile = files.find(f => f.id === activeFileId);
  const validFileCount = files.filter(f => f.path.trim() && f.content.trim()).length;
  const projectType = detectProjectType(files);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle className="flex items-center gap-2" data-testid="text-import-title">
            <FileCode className="w-5 h-5" />
            Import Code
          </DialogTitle>
          <DialogDescription>
            Paste your code files or drag and drop a project folder to import it into LocalForge.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="px-6 py-3 border-b shrink-0">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex-1 min-w-[200px]">
                <Label htmlFor="project-name" className="text-xs text-muted-foreground mb-1 block">Project Name</Label>
                <Input
                  id="project-name"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="My Imported Project"
                  data-testid="input-import-project-name"
                />
              </div>
              {validFileCount > 0 && (
                <div className="flex items-center gap-2 pt-4">
                  <Badge variant="secondary" data-testid="badge-file-count">
                    {validFileCount} {validFileCount === 1 ? "file" : "files"}
                  </Badge>
                  {projectType !== "Unknown" && (
                    <Badge variant="outline" data-testid="badge-project-type">
                      {projectType}
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </div>

          <div
            className={`mx-6 mt-3 border-2 border-dashed rounded-md p-4 text-center transition-colors shrink-0 ${
              isDragOver ? "border-primary bg-primary/5" : "border-muted-foreground/20"
            }`}
            onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            data-testid="dropzone-import"
          >
            <FolderUp className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground mb-2">
              Drag and drop files or folders here
            </p>
            <div className="flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                data-testid="button-upload-files"
              >
                <Upload className="w-3.5 h-3.5 mr-1.5" />
                Upload Files
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => folderInputRef.current?.click()}
                data-testid="button-upload-folder"
              >
                <FolderUp className="w-3.5 h-3.5 mr-1.5" />
                Upload Folder
              </Button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFileInput}
              data-testid="input-file-upload"
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              {...({ webkitdirectory: "", directory: "" } as React.InputHTMLAttributes<HTMLInputElement>)}
              className="hidden"
              onChange={handleFileInput}
              data-testid="input-folder-upload"
            />
          </div>

          <div className="flex flex-1 overflow-hidden mt-3 mx-6 mb-3 border rounded-md">
            <div className="w-48 border-r bg-muted/30 flex flex-col shrink-0">
              <div className="flex items-center justify-between px-3 py-2 border-b">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Files</span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={addFile}
                  title="Add file"
                  data-testid="button-add-file"
                >
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </div>
              <ScrollArea className="flex-1">
                <div className="p-1">
                  {files.map((file) => (
                    <div
                      key={file.id}
                      className={`flex items-center gap-1 px-2 py-1.5 rounded-md cursor-pointer text-xs group ${
                        activeFileId === file.id
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover-elevate"
                      }`}
                      onClick={() => setActiveFileId(file.id)}
                      data-testid={`file-tab-${file.id}`}
                    >
                      <File className="w-3 h-3 shrink-0" />
                      <span className="truncate flex-1">
                        {file.path || "untitled"}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5 invisible group-hover:visible shrink-0"
                        onClick={(e) => { e.stopPropagation(); removeFile(file.id); }}
                        data-testid={`button-remove-file-${file.id}`}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>

            <div className="flex-1 flex flex-col overflow-hidden">
              {activeFile ? (
                <>
                  <div className="px-3 py-2 border-b shrink-0">
                    <Input
                      value={activeFile.path}
                      onChange={(e) => updateFile(activeFile.id, { path: e.target.value })}
                      placeholder="src/App.tsx"
                      className="h-7 text-xs font-mono"
                      data-testid="input-file-path"
                    />
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <Textarea
                      value={activeFile.content}
                      onChange={(e) => updateFile(activeFile.id, { content: e.target.value })}
                      placeholder="Paste your code here..."
                      className="h-full w-full resize-none border-0 rounded-none font-mono text-xs focus-visible:ring-0"
                      data-testid="textarea-file-content"
                    />
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
                  Select a file to edit
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-muted-foreground">
            {validFileCount > 0
              ? `${validFileCount} file${validFileCount !== 1 ? "s" : ""} ready to import`
              : "Add files to get started"}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => { resetForm(); onOpenChange(false); }}
              data-testid="button-import-cancel"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={importMutation.isPending || validFileCount === 0 || !projectName.trim()}
              data-testid="button-import-submit"
            >
              {importMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  Import Project
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
