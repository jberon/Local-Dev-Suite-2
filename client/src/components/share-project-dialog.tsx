import { useState, useRef } from "react";
import { Share2, Download, Upload, Copy, Check, Link, FileJson, AlertTriangle, ClipboardPaste, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

export interface ShareBundle {
  version: 1;
  name: string;
  description: string;
  code: string;
  files: Array<{ path: string; content: string }>;
  prompt: string;
  exportedAt: number;
}

export interface ShareProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: {
    id: string;
    name: string;
    description?: string;
    generatedCode?: string;
    generatedFiles?: Array<{ path: string; content: string }>;
    messages?: Array<{ id: string; role: string; content: string; timestamp: number }>;
    lastPrompt?: string;
  } | null;
  onImport?: (data: ShareBundle) => void;
}

function encodeToSafeBase64(data: string): string {
  try {
    return btoa(encodeURIComponent(data))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=/g, "");
  } catch (error) {
    console.error("Failed to encode data:", error);
    return "";
  }
}

function decodeFromSafeBase64(encoded: string): string {
  try {
    const padded = encoded
      .replace(/\-/g, "+")
      .replace(/_/g, "/");
    
    const paddingNeeded = (4 - (padded.length % 4)) % 4;
    const withPadding = padded + "=".repeat(paddingNeeded);
    
    return decodeURIComponent(atob(withPadding));
  } catch (error) {
    console.error("Failed to decode data:", error);
    return "";
  }
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}

function ExportTab({ project }: { project: NonNullable<ShareProjectDialogProps["project"]> }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const bundle: ShareBundle = {
    version: 1,
    name: project.name,
    description: project.description || "",
    code: project.generatedCode || "",
    files: project.generatedFiles || [],
    prompt: project.lastPrompt || "",
    exportedAt: Date.now(),
  };

  const bundleJson = JSON.stringify(bundle);
  const encoded = encodeToSafeBase64(bundleJson);
  const encodedSize = new Blob([encoded]).size;
  const isLarge = encodedSize > 500 * 1024;

  const shareUrl = `${window.location.origin}?share=${encoded}`;

  const handleDownloadJSON = () => {
    setDownloading(true);
    try {
      const element = document.createElement("a");
      const file = new Blob([bundleJson], { type: "application/json" });
      element.href = URL.createObjectURL(file);
      element.download = `${project.name.toLowerCase().replace(/[^a-z0-9]/g, "-")}-export.json`;
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
      toast({ title: "Downloaded successfully" });
    } catch (error) {
      console.error("Download error:", error);
      toast({ title: "Download failed", description: "Could not download the JSON file" });
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyShareLink = () => {
    try {
      navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({ title: "Share link copied to clipboard" });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Copy error:", error);
      toast({ title: "Failed to copy", description: "Could not copy link to clipboard" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-md border border-border bg-muted/40 p-3" data-testid="stat-files">
          <p className="text-xs text-muted-foreground">Files</p>
          <p className="text-lg font-semibold">{project.generatedFiles?.length || 0}</p>
        </div>
        <div className="rounded-md border border-border bg-muted/40 p-3" data-testid="stat-code-size">
          <p className="text-xs text-muted-foreground">Code Size</p>
          <p className="text-lg font-semibold">{formatFileSize((project.generatedCode || "").length)}</p>
        </div>
        <div className="rounded-md border border-border bg-muted/40 p-3" data-testid="stat-encoded-size">
          <p className="text-xs text-muted-foreground">Encoded</p>
          <p className="text-lg font-semibold">{formatFileSize(encodedSize)}</p>
        </div>
      </div>

      {isLarge && (
        <Card className="border-amber-200 dark:border-amber-900/30 bg-amber-50 dark:bg-amber-950/20">
          <CardContent className="flex gap-3 p-3">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-500" />
            <div className="text-sm text-amber-800 dark:text-amber-200">
              <p className="font-medium">File size warning</p>
              <p className="text-xs mt-1 opacity-90">The encoded share link is {formatFileSize(encodedSize)}, which may be too large for some browsers</p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        <Button
          onClick={handleDownloadJSON}
          disabled={downloading}
          className="w-full"
          data-testid="button-download-json"
        >
          {downloading ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Download className="h-4 w-4 mr-2" />
          )}
          Download JSON
        </Button>

        <Button
          variant="outline"
          onClick={handleCopyShareLink}
          className="w-full"
          data-testid="button-copy-share-link"
        >
          {copied ? (
            <Check className="h-4 w-4 mr-2" />
          ) : (
            <Copy className="h-4 w-4 mr-2" />
          )}
          {copied ? "Copied!" : "Copy Share Link"}
        </Button>
      </div>

      <Card className="hover-elevate border-border">
        <CardContent className="p-3">
          <p className="text-xs font-medium text-muted-foreground mb-2">Share Link Preview</p>
          <div className="flex gap-2 items-center">
            <Link className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <input
              type="text"
              value={shareUrl}
              readOnly
              className="text-xs bg-transparent font-mono flex-1 min-w-0 truncate text-muted-foreground"
              data-testid="text-share-url"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ImportTab({ onImport }: { onImport: (data: ShareBundle) => void }) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pasteUrl, setPasteUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [previewData, setPreviewData] = useState<ShareBundle | null>(null);

  const processBundle = (bundle: ShareBundle) => {
    setPreviewData(bundle);
  };

  const handleFileSelect = async (file: File | null) => {
    if (!file) return;

    setImporting(true);
    try {
      const text = await file.text();
      const bundle = JSON.parse(text) as ShareBundle;

      if (!bundle.version || bundle.version !== 1) {
        throw new Error("Invalid bundle format");
      }

      if (!bundle.name || !bundle.code === undefined) {
        throw new Error("Missing required fields in bundle");
      }

      processBundle(bundle);
      toast({ title: "File loaded successfully" });
    } catch (error) {
      console.error("File parse error:", error);
      toast({
        title: "Invalid file",
        description: error instanceof Error ? error.message : "Could not parse the JSON file",
      });
    } finally {
      setImporting(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file?.type === "application/json") {
      handleFileSelect(file);
    } else {
      toast({
        title: "Invalid file type",
        description: "Please drop a JSON file",
      });
    }
  };

  const handlePasteUrl = async () => {
    if (!pasteUrl.trim()) {
      toast({ title: "Please enter a share link" });
      return;
    }

    setImporting(true);
    try {
      const url = new URL(pasteUrl.startsWith("http") ? pasteUrl : `https://${pasteUrl}`);
      const shareParam = url.searchParams.get("share");

      if (!shareParam) {
        throw new Error("No share data found in URL");
      }

      const decoded = decodeFromSafeBase64(shareParam);
      if (!decoded) {
        throw new Error("Failed to decode share data");
      }

      const bundle = JSON.parse(decoded) as ShareBundle;

      if (!bundle.version || bundle.version !== 1) {
        throw new Error("Invalid bundle format");
      }

      if (!bundle.name || bundle.code === undefined) {
        throw new Error("Missing required fields in bundle");
      }

      processBundle(bundle);
      setPasteUrl("");
      toast({ title: "Share link loaded successfully" });
    } catch (error) {
      console.error("URL parse error:", error);
      toast({
        title: "Invalid share link",
        description: error instanceof Error ? error.message : "Could not parse the share link",
      });
    } finally {
      setImporting(false);
    }
  };

  const handleConfirmImport = () => {
    if (previewData) {
      onImport?.(previewData);
      setPreviewData(null);
      toast({ title: "Project imported successfully" });
    }
  };

  if (previewData) {
    return (
      <div className="space-y-4">
        <Card className="hover-elevate">
          <CardContent className="p-4">
            <div className="space-y-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Project Name</p>
                <p className="text-sm font-semibold" data-testid="text-preview-name">
                  {previewData.name}
                </p>
              </div>
              {previewData.description && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Description</p>
                  <p className="text-sm text-muted-foreground line-clamp-2" data-testid="text-preview-desc">
                    {previewData.description}
                  </p>
                </div>
              )}
              <div className="grid grid-cols-3 gap-2 pt-2">
                <div className="rounded border border-border bg-muted/40 p-2">
                  <p className="text-xs text-muted-foreground">Files</p>
                  <p className="text-sm font-semibold">{previewData.files.length}</p>
                </div>
                <div className="rounded border border-border bg-muted/40 p-2">
                  <p className="text-xs text-muted-foreground">Code</p>
                  <p className="text-sm font-semibold">{formatFileSize(previewData.code.length)}</p>
                </div>
                <div className="rounded border border-border bg-muted/40 p-2">
                  <p className="text-xs text-muted-foreground">Prompt</p>
                  <p className="text-sm font-semibold">{previewData.prompt ? "Yes" : "No"}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setPreviewData(null)}
            className="flex-1"
            data-testid="button-cancel-import"
          >
            Cancel
          </Button>
          <Button
            onClick={handleConfirmImport}
            className="flex-1"
            data-testid="button-confirm-import"
          >
            Import Project
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        onClick={() => fileInputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-md p-6 text-center cursor-pointer transition-colors ${
          dragOver
            ? "border-primary bg-primary/5"
            : "border-muted-foreground/30 hover:border-primary/50 hover:bg-primary/5"
        }`}
        data-testid="area-file-drop"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
          className="hidden"
          data-testid="input-file"
        />
        <FileJson className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
        <p className="text-sm font-medium mb-1">Drag & drop a JSON file here</p>
        <p className="text-xs text-muted-foreground">or click to browse</p>
      </div>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-muted-foreground/30" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="px-2 bg-background text-muted-foreground">Or paste a share link</span>
        </div>
      </div>

      <div className="space-y-2">
        <Input
          placeholder="Paste share link or URL with ?share= parameter..."
          value={pasteUrl}
          onChange={(e) => setPasteUrl(e.target.value)}
          disabled={importing}
          data-testid="input-paste-url"
        />
        <Button
          onClick={handlePasteUrl}
          disabled={!pasteUrl.trim() || importing}
          variant="outline"
          className="w-full"
          data-testid="button-paste-url"
        >
          {importing ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <ClipboardPaste className="h-4 w-4 mr-2" />
          )}
          Load from URL
        </Button>
      </div>
    </div>
  );
}

export function ShareProjectDialog({
  open,
  onOpenChange,
  project,
  onImport = () => {},
}: ShareProjectDialogProps) {
  const [activeTab, setActiveTab] = useState<"export" | "import">("export");

  if (!project) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" data-testid="dialog-share-project">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2" data-testid="text-share-title">
            <Share2 className="h-5 w-5 text-primary" />
            Share "{project.name}"
          </DialogTitle>
          <DialogDescription data-testid="text-share-desc">
            Export your project or import from a share link
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-2 border-b border-border -mx-6 px-6 mb-4">
          <button
            onClick={() => setActiveTab("export")}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === "export"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
            data-testid="button-tab-export"
          >
            <Download className="h-4 w-4 inline mr-1.5" />
            Export
          </button>
          <button
            onClick={() => setActiveTab("import")}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === "import"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
            data-testid="button-tab-import"
          >
            <Upload className="h-4 w-4 inline mr-1.5" />
            Import
          </button>
        </div>

        {activeTab === "export" ? (
          <ExportTab project={project} />
        ) : (
          <ImportTab onImport={onImport} />
        )}
      </DialogContent>
    </Dialog>
  );
}
