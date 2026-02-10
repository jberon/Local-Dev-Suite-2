import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Loader2,
  CheckCircle2,
  ExternalLink,
  Upload,
  AlertCircle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { type GitRepo, type GitConnection, apiCall } from "./types";

interface PublishSectionProps {
  activeConnection: GitConnection;
  selectedRepo: GitRepo;
  projects: Array<{ id: string; name: string }>;
}

export function PublishSection({
  activeConnection,
  selectedRepo,
  projects,
}: PublishSectionProps) {
  const { toast } = useToast();
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [pushing, setPushing] = useState(false);
  const [commitMessage, setCommitMessage] = useState("");
  const [autoPublish, setAutoPublish] = useState(false);
  const [lastPushResult, setLastPushResult] = useState<{ success: boolean; commitUrl?: string; error?: string } | null>(null);

  async function pushToRepo() {
    if (!activeConnection || !selectedRepo || !selectedProjectId) return;
    setPushing(true);
    setLastPushResult(null);
    try {
      const parts = selectedRepo.fullName.split("/");
      const owner = parts.slice(0, -1).join("/");
      const repo = parts[parts.length - 1];
      const res = await apiCall("/push", {
        provider: activeConnection.provider,
        token: activeConnection.token,
        owner,
        repo,
        projectId: selectedProjectId,
        commitMessage: commitMessage || undefined,
        branch: selectedRepo.defaultBranch,
      });
      const data = await res.json();
      setLastPushResult(data);
      if (data.success) {
        toast({
          title: "Published",
          description: `Code pushed to ${selectedRepo.fullName} successfully.`,
        });
      } else {
        toast({
          title: "Push Failed",
          description: data.error || "Failed to push code to repository.",
          variant: "destructive",
        });
      }
    } catch {
      setLastPushResult({ success: false, error: "Network error" });
      toast({
        title: "Error",
        description: "Could not push code. Please try again.",
        variant: "destructive",
      });
    }
    setPushing(false);
  }

  return (
    <Card className="overflow-visible">
      <div className="p-5 space-y-4">
        <h2 className="text-sm font-medium text-foreground" data-testid="text-publish-label">
          Publish to {selectedRepo.fullName}
        </h2>

        <div className="space-y-3">
          <div className="space-y-2">
            <Label>Project</Label>
            <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
              <SelectTrigger data-testid="select-project">
                <SelectValue placeholder="Select a project to publish" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id} data-testid={`select-project-${p.id}`}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Commit Message (optional)</Label>
            <Input
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              placeholder={`Update from LocalForge - ${new Date().toISOString().split("T")[0]}`}
              data-testid="input-commit-message"
            />
          </div>

          <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/30">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">Auto-publish</p>
              <p className="text-xs text-muted-foreground">
                Automatically push after every successful generation
              </p>
            </div>
            <Switch
              checked={autoPublish}
              onCheckedChange={setAutoPublish}
              data-testid="switch-auto-publish"
            />
          </div>

          <Button
            onClick={pushToRepo}
            disabled={!selectedProjectId || pushing}
            className="w-full gap-2"
            data-testid="button-push-to-repo"
          >
            {pushing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Pushing...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Push to {selectedRepo.fullName}
              </>
            )}
          </Button>

          {lastPushResult && (
            <div
              className={`p-3 rounded-md flex items-start gap-2 ${
                lastPushResult.success
                  ? "bg-emerald-500/10 border border-emerald-500/20"
                  : "bg-destructive/10 border border-destructive/20"
              }`}
              data-testid="text-push-result"
            >
              {lastPushResult.success ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                      Successfully published
                    </p>
                    {lastPushResult.commitUrl && (
                      <a
                        href={lastPushResult.commitUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline flex items-center gap-1 mt-1"
                        data-testid="link-commit-url"
                      >
                        View commit
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                  <p className="text-sm text-destructive">
                    {lastPushResult.error || "Push failed"}
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
