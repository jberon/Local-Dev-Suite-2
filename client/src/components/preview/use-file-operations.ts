import { useState, useCallback, useEffect } from "react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { getErrorMessage } from "@/lib/errors";
import type { GeneratedFile } from "@shared/schema";

interface UseFileOperationsOptions {
  projectId?: string;
  generatedFiles: GeneratedFile[];
  onFilesUpdate?: () => void;
  toast: (opts: { title: string; description?: string; variant?: "default" | "destructive" }) => void;
}

interface UseFileOperationsReturn {
  selectedFile: GeneratedFile | null;
  editingFileContent: string | null;
  hasFileChanges: boolean;
  isFileSaving: boolean;
  handleCreateFile: ((path: string, content: string) => Promise<void>) | undefined;
  handleDeleteFile: ((path: string) => Promise<void>) | undefined;
  handleUpsertFile: ((path: string, content: string) => Promise<void>) | undefined;
  handleSaveFile: () => Promise<void>;
  handleSelectFile: (file: GeneratedFile) => void;
  handleFileContentChange: (value: string | undefined) => void;
}

export function useFileOperations({
  projectId,
  generatedFiles,
  onFilesUpdate,
  toast,
}: UseFileOperationsOptions): UseFileOperationsReturn {
  const [selectedFile, setSelectedFile] = useState<GeneratedFile | null>(generatedFiles[0] || null);
  const [editingFileContent, setEditingFileContent] = useState<string | null>(null);
  const [hasFileChanges, setHasFileChanges] = useState(false);
  const [isFileSaving, setIsFileSaving] = useState(false);

  const handleCreateFileImpl = useCallback(async (path: string, content: string) => {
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

  const handleDeleteFileImpl = useCallback(async (path: string) => {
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

  const handleUpsertFileImpl = useCallback(async (path: string, content: string) => {
    if (!projectId) return;
    try {
      await apiRequest("PATCH", `/api/projects/${projectId}/files`, { path, content });
      await queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      onFilesUpdate?.();
      toast({ title: "Asset Uploaded", description: `Saved ${path}` });
    } catch (error: unknown) {
      toast({ title: "Error", description: getErrorMessage(error) || "Failed to upload asset", variant: "destructive" });
    }
  }, [projectId, onFilesUpdate, toast]);

  const handleCreateFile = projectId ? handleCreateFileImpl : undefined;
  const handleDeleteFile = projectId ? handleDeleteFileImpl : undefined;
  const handleUpsertFile = projectId ? handleUpsertFileImpl : undefined;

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

  useEffect(() => {
    if (!selectedFile && generatedFiles.length > 0) {
      setSelectedFile(generatedFiles[0]);
    }
  }, [generatedFiles, selectedFile]);

  return {
    selectedFile,
    editingFileContent,
    hasFileChanges,
    isFileSaving,
    handleCreateFile,
    handleDeleteFile,
    handleUpsertFile,
    handleSaveFile,
    handleSelectFile,
    handleFileContentChange,
  };
}
