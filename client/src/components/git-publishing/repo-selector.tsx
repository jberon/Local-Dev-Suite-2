import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  GitBranch,
  Plus,
  Loader2,
  Lock,
  Globe,
  RefreshCw,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { type GitRepo, type GitConnection, type ProviderInfo, apiCall } from "./types";

interface RepoSelectorProps {
  activeConnection: GitConnection;
  currentProviderInfo: ProviderInfo;
  repos: GitRepo[];
  setRepos: React.Dispatch<React.SetStateAction<GitRepo[]>>;
  selectedRepo: GitRepo | null;
  setSelectedRepo: (repo: GitRepo | null) => void;
  loadingRepos: boolean;
  onRefreshRepos: () => void;
}

export function RepoSelector({
  activeConnection,
  currentProviderInfo,
  repos,
  setRepos,
  selectedRepo,
  setSelectedRepo,
  loadingRepos,
  onRefreshRepos,
}: RepoSelectorProps) {
  const { toast } = useToast();
  const [createRepoOpen, setCreateRepoOpen] = useState(false);
  const [newRepoName, setNewRepoName] = useState("");
  const [newRepoPrivate, setNewRepoPrivate] = useState(true);
  const [creatingRepo, setCreatingRepo] = useState(false);

  async function createNewRepo() {
    if (!activeConnection || !newRepoName.trim()) return;
    setCreatingRepo(true);
    try {
      const res = await apiCall("/create-repo", {
        provider: activeConnection.provider,
        token: activeConnection.token,
        name: newRepoName.trim(),
        isPrivate: newRepoPrivate,
      });
      const data = await res.json();
      if (data.repo) {
        setRepos((prev) => [data.repo, ...prev]);
        setSelectedRepo(data.repo);
        setCreateRepoOpen(false);
        setNewRepoName("");
        toast({
          title: "Repository Created",
          description: `${data.repo.fullName} has been created successfully.`,
        });
      } else {
        toast({
          title: "Creation Failed",
          description: data.error || "Could not create repository.",
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: "Error",
        description: "Failed to create repository. Please try again.",
        variant: "destructive",
      });
    }
    setCreatingRepo(false);
  }

  return (
    <Card className="overflow-visible">
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-sm font-medium text-foreground" data-testid="text-select-repo-label">
            Select Repository
          </h2>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={onRefreshRepos}
              disabled={loadingRepos}
              data-testid="button-refresh-repos"
            >
              <RefreshCw className={`h-4 w-4 ${loadingRepos ? "animate-spin" : ""}`} />
            </Button>
            <Dialog open={createRepoOpen} onOpenChange={setCreateRepoOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1" data-testid="button-create-repo">
                  <Plus className="h-3 w-3" />
                  New Repo
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Repository</DialogTitle>
                  <DialogDescription>
                    Create a new repository on {currentProviderInfo.name}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <div className="space-y-2">
                    <Label>Repository Name</Label>
                    <Input
                      value={newRepoName}
                      onChange={(e) => setNewRepoName(e.target.value)}
                      placeholder="my-awesome-app"
                      data-testid="input-new-repo-name"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="space-y-1">
                      <Label>Visibility</Label>
                      <p className="text-xs text-muted-foreground">
                        {newRepoPrivate ? "Only you can see this repository" : "Anyone can see this repository"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">{newRepoPrivate ? "Private" : "Public"}</span>
                      <Switch
                        checked={newRepoPrivate}
                        onCheckedChange={setNewRepoPrivate}
                        data-testid="switch-repo-visibility"
                      />
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    onClick={createNewRepo}
                    disabled={!newRepoName.trim() || creatingRepo}
                    data-testid="button-confirm-create-repo"
                  >
                    {creatingRepo ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Creating...
                      </>
                    ) : (
                      "Create Repository"
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {loadingRepos ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" />
            Loading repositories...
          </div>
        ) : repos.length > 0 ? (
          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {repos.map((repo) => (
              <button
                key={repo.id}
                onClick={() => setSelectedRepo(repo)}
                className={`w-full text-left p-3 rounded-md border transition-colors hover-elevate ${
                  selectedRepo?.id === repo.id
                    ? "border-primary bg-primary/5"
                    : "border-border"
                }`}
                data-testid={`button-repo-${repo.name}`}
                aria-label={`Select repository ${repo.fullName}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <GitBranch className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-sm font-medium text-foreground truncate">
                      {repo.fullName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {repo.private ? (
                      <Lock className="h-3 w-3 text-muted-foreground" />
                    ) : (
                      <Globe className="h-3 w-3 text-muted-foreground" />
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="text-center py-6 text-muted-foreground text-sm">
            No repositories found. Create one to get started.
          </div>
        )}
      </div>
    </Card>
  );
}
