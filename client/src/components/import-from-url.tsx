import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Globe, Loader2, ArrowRight, AlertTriangle, Check } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ImportJob {
  id: string;
  sourceUrl: string;
  status: string;
  extractedData: any;
  generatedPrompt: string | null;
  errorMessage: string | null;
  createdAt: number;
  completedAt: number | null;
}

interface ImportFromUrlProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImportComplete: (prompt: string) => void;
}

export function ImportFromUrl({ open, onOpenChange, onImportComplete }: ImportFromUrlProps) {
  const [url, setUrl] = useState("");
  const [job, setJob] = useState<ImportJob | null>(null);
  const { toast } = useToast();

  const importMut = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/import", { sourceUrl: url });
      return res.json() as Promise<ImportJob>;
    },
    onSuccess: (data) => {
      setJob(data);
      toast({ title: "Import started", description: "Analyzing the URL..." });
      pollJob(data.id);
    },
    onError: (err: Error) => {
      toast({ title: "Import failed", description: err.message, variant: "destructive" });
    },
  });

  const pollJob = async (jobId: string) => {
    let attempts = 0;
    const maxAttempts = 30;
    const interval = setInterval(async () => {
      try {
        attempts++;
        const res = await fetch(`/api/import/${jobId}`);
        const data = await res.json() as ImportJob;
        setJob(data);
        if (data.status === "completed" || data.status === "failed" || attempts >= maxAttempts) {
          clearInterval(interval);
          if (data.status === "completed" && data.generatedPrompt) {
            toast({ title: "Import complete", description: "Prompt generated from URL." });
          }
        }
      } catch {
        clearInterval(interval);
      }
    }, 2000);
  };

  const handleImport = () => {
    if (!url.trim()) return;
    importMut.mutate();
  };

  const handleUsePrompt = () => {
    if (job?.generatedPrompt) {
      onImportComplete(job.generatedPrompt);
      onOpenChange(false);
      setJob(null);
      setUrl("");
    }
  };

  const isValidUrl = (value: string) => {
    try {
      new URL(value);
      return true;
    } catch {
      return false;
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) { setJob(null); setUrl(""); } }}>
      <DialogContent className="max-w-md" data-testid="dialog-import-url">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2" data-testid="text-import-title">
            <Globe className="h-5 w-5 text-primary" />
            Import from URL
          </DialogTitle>
          <DialogDescription data-testid="text-import-desc">
            Paste a website URL to analyze its design and generate a similar app.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="import-url">Website URL</Label>
            <div className="flex gap-2">
              <Input
                id="import-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                disabled={importMut.isPending || (job?.status === "processing")}
                data-testid="input-import-url"
              />
              <Button
                onClick={handleImport}
                disabled={!url.trim() || !isValidUrl(url) || importMut.isPending || (job?.status === "processing")}
                data-testid="button-start-import"
              >
                {importMut.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
              </Button>
            </div>
            {url && !isValidUrl(url) && (
              <p className="text-xs text-destructive" data-testid="text-invalid-url">Enter a valid URL (e.g., https://example.com)</p>
            )}
          </div>

          {job && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Status:</span>
                <Badge
                  variant="secondary"
                  className={`text-xs ${
                    job.status === "completed" ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" :
                    job.status === "failed" ? "bg-destructive/10 text-destructive border-destructive/20" :
                    "bg-amber-500/10 text-amber-600 border-amber-500/20"
                  } border`}
                  data-testid="badge-import-status"
                >
                  {job.status === "processing" && <Loader2 className="h-3 w-3 animate-spin mr-1" />}
                  {job.status === "completed" && <Check className="h-3 w-3 mr-1" />}
                  {job.status === "failed" && <AlertTriangle className="h-3 w-3 mr-1" />}
                  {job.status}
                </Badge>
              </div>

              {job.status === "failed" && job.errorMessage && (
                <div className="p-2 bg-destructive/5 rounded-md border border-destructive/20">
                  <p className="text-xs text-destructive" data-testid="text-import-error">{job.errorMessage}</p>
                </div>
              )}

              {job.status === "completed" && job.generatedPrompt && (
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Generated prompt</Label>
                  <div className="p-2 bg-muted rounded-md max-h-32 overflow-y-auto">
                    <p className="text-xs whitespace-pre-wrap" data-testid="text-generated-prompt">{job.generatedPrompt}</p>
                  </div>
                  <Button onClick={handleUsePrompt} className="w-full gap-1.5" data-testid="button-use-prompt">
                    <ArrowRight className="h-4 w-4" />
                    Use This Prompt
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
