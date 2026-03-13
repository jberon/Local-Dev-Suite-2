import { useState, useRef, useCallback, useEffect } from "react";
import type { ConsoleLog } from "../console-panel";
import { apiRequest } from "@/lib/queryClient";
import type { editor } from "monaco-editor";

interface UseCodeEditorParams {
  code: string;
  projectId?: string;
  isGenerating: boolean;
  onCodeUpdate?: (code: string) => void;
  autoHealEnabledRef: React.MutableRefObject<boolean>;
  reportAutoHealErrorRef: React.MutableRefObject<(err: { message: string; line?: number; type?: string }) => void>;
  nonceRef: React.MutableRefObject<string>;
  toast: (opts: { title: string; description: string; variant?: "default" | "destructive" }) => void;
}

export function useCodeEditor({
  code,
  projectId,
  isGenerating,
  onCodeUpdate,
  autoHealEnabledRef,
  reportAutoHealErrorRef,
  nonceRef,
  toast,
}: UseCodeEditorParams) {
  const [localCode, setLocalCode] = useState(code);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleLog[]>([]);
  const [iframeKey, setIframeKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [selectedCode, setSelectedCode] = useState("");
  const [selectionRange, setSelectionRange] = useState<{
    startLineNumber: number;
    startColumn: number;
    endLineNumber: number;
    endColumn: number;
  } | null>(null);
  const [showAssistant, setShowAssistant] = useState(false);

  useEffect(() => {
    const handler = () => setIframeKey(k => k + 1);
    window.addEventListener("reload-preview", handler);
    return () => window.removeEventListener("reload-preview", handler);
  }, []);

  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleEditorMount = useCallback((editorInstance: editor.IStandaloneCodeEditor) => {
    editorRef.current = editorInstance;

    editorInstance.onDidChangeCursorSelection(() => {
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

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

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

  return {
    localCode,
    setLocalCode,
    hasUnsavedChanges,
    setHasUnsavedChanges,
    isSaving,
    consoleLogs,
    setConsoleLogs,
    iframeKey,
    setIframeKey,
    copied,
    selectedCode,
    selectionRange,
    showAssistant,
    editorRef,
    handleEditorMount,
    saveCode,
    handleCodeChange,
    handleManualSave,
    handleCopy,
  };
}
