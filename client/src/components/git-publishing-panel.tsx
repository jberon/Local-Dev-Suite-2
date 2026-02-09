import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  GitBranch,
  Plus,
  Loader2,
  CheckCircle2,
  ExternalLink,
  Lock,
  Globe,
  Upload,
  Eye,
  EyeOff,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { SiGithub, SiGitlab, SiBitbucket } from "react-icons/si";
import { ThemeToggle } from "@/components/theme-toggle";
import { useToast } from "@/hooks/use-toast";

type GitProvider = "github" | "gitlab" | "bitbucket";

interface GitRepo {
  id: string;
  name: string;
  fullName: string;
  url: string;
  private: boolean;
  defaultBranch: string;
}

interface GitUser {
  login: string;
  name?: string;
  avatarUrl?: string;
}

interface GitConnection {
  provider: GitProvider;
  token: string;
  user: GitUser | null;
  validated: boolean;
}

interface GitPublishingPanelProps {
  onBack: () => void;
  projects: Array<{ id: string; name: string }>;
}

const PROVIDERS: Array<{
  id: GitProvider;
  name: string;
  icon: typeof SiGithub;
  tokenUrl: string;
  tokenHelp: string;
}> = [
  {
    id: "github",
    name: "GitHub",
    icon: SiGithub,
    tokenUrl: "https://github.com/settings/tokens/new",
    tokenHelp: "Create a Personal Access Token with 'repo' scope",
  },
  {
    id: "gitlab",
    name: "GitLab",
    icon: SiGitlab,
    tokenUrl: "https://gitlab.com/-/user_settings/personal_access_tokens",
    tokenHelp: "Create a Personal Access Token with 'api' scope",
  },
  {
    id: "bitbucket",
    name: "Bitbucket",
    icon: SiBitbucket,
    tokenUrl: "https://bitbucket.org/account/settings/app-passwords/",
    tokenHelp: "Create an App Password with 'Repositories: Write' permission",
  },
];

function apiCall(endpoint: string, body: Record<string, unknown>) {
  return fetch(`/api/git${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function GitPublishingPanel({ onBack, projects }: GitPublishingPanelProps) {
  const { toast } = useToast();
  const [connections, setConnections] = useState<GitConnection[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<GitProvider>("github");
  const [tokenInput, setTokenInput] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [validating, setValidating] = useState(false);
  const [repos, setRepos] = useState<GitRepo[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [selectedRepo, setSelectedRepo] = useState<GitRepo | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [pushing, setPushing] = useState(false);
  const [commitMessage, setCommitMessage] = useState("");
  const [autoPublish, setAutoPublish] = useState(false);
  const [createRepoOpen, setCreateRepoOpen] = useState(false);
  const [newRepoName, setNewRepoName] = useState("");
  const [newRepoPrivate, setNewRepoPrivate] = useState(true);
  const [creatingRepo, setCreatingRepo] = useState(false);
  const [lastPushResult, setLastPushResult] = useState<{ success: boolean; commitUrl?: string; error?: string } | null>(null);

  const activeConnection = connections.find((c) => c.provider === selectedProvider);

  useEffect(() => {
    if (activeConnection?.validated && activeConnection.token) {
      loadRepos();
    }
  }, [activeConnection?.validated]);

  async function validateToken() {
    if (!tokenInput.trim()) return;
    setValidating(true);
    try {
      const res = await apiCall("/validate-token", {
        provider: selectedProvider,
        token: tokenInput,
      });
      const data = await res.json();
      if (data.valid) {
        const newConn: GitConnection = {
          provider: selectedProvider,
          token: tokenInput,
          user: data.user || null,
          validated: true,
        };
        setConnections((prev) => {
          const filtered = prev.filter((c) => c.provider !== selectedProvider);
          return [...filtered, newConn];
        });
        setTokenInput("");
        toast({
          title: "Connected",
          description: `Successfully connected to ${PROVIDERS.find((p) => p.id === selectedProvider)?.name} as ${data.user?.login || "user"}`,
        });
      } else {
        toast({
          title: "Connection Failed",
          description: data.error || "Invalid token. Please check and try again.",
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: "Connection Error",
        description: "Could not reach the server. Please try again.",
        variant: "destructive",
      });
    }
    setValidating(false);
  }

  async function loadRepos() {
    if (!activeConnection) return;
    setLoadingRepos(true);
    try {
      const res = await apiCall("/repos", {
        provider: activeConnection.provider,
        token: activeConnection.token,
      });
      const data = await res.json();
      setRepos(data.repos || []);
    } catch {
      setRepos([]);
    }
    setLoadingRepos(false);
  }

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

  function disconnectProvider() {
    setConnections((prev) => prev.filter((c) => c.provider !== selectedProvider));
    setRepos([]);
    setSelectedRepo(null);
    setLastPushResult(null);
    toast({ title: "Disconnected", description: `${PROVIDERS.find((p) => p.id === selectedProvider)?.name} has been disconnected.` });
  }

  const currentProviderInfo = PROVIDERS.find((p) => p.id === selectedProvider)!;

  return (
    <div className="p-6 max-w-[800px] mx-auto">
      <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onBack} data-testid="button-git-back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <GitBranch className="h-5 w-5 text-foreground" />
          <h1 className="text-2xl font-semibold text-foreground" data-testid="text-git-title">
            Git Publishing
          </h1>
        </div>
        <ThemeToggle />
      </div>

      <div className="space-y-6">
        <Card className="overflow-visible">
          <div className="p-5 space-y-4">
            <div>
              <h2 className="text-sm font-medium text-foreground mb-3" data-testid="text-provider-label">Select Provider</h2>
              <div className="grid grid-cols-3 gap-3">
                {PROVIDERS.map((prov) => {
                  const ProvIcon = prov.icon;
                  const isActive = selectedProvider === prov.id;
                  const isConnected = connections.some((c) => c.provider === prov.id && c.validated);
                  return (
                    <button
                      key={prov.id}
                      onClick={() => setSelectedProvider(prov.id)}
                      className={`relative p-4 rounded-md border text-center transition-colors hover-elevate ${
                        isActive
                          ? "border-primary bg-primary/5"
                          : "border-border"
                      }`}
                      data-testid={`button-provider-${prov.id}`}
                      aria-label={`Select ${prov.name} as git provider`}
                    >
                      <ProvIcon className="h-6 w-6 mx-auto mb-2 text-foreground" />
                      <p className="text-sm font-medium text-foreground">{prov.name}</p>
                      {isConnected && (
                        <Badge variant="secondary" className="absolute -top-2 -right-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 border">
                          <CheckCircle2 className="h-3 w-3" />
                        </Badge>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>

        {!activeConnection?.validated ? (
          <Card className="overflow-visible">
            <div className="p-5 space-y-4">
              <div>
                <h2 className="text-sm font-medium text-foreground mb-1" data-testid="text-connect-label">
                  Connect to {currentProviderInfo.name}
                </h2>
                <p className="text-xs text-muted-foreground mb-3">
                  {currentProviderInfo.tokenHelp}
                </p>
              </div>
              <div className="space-y-3">
                <div className="relative">
                  <Input
                    type={showToken ? "text" : "password"}
                    placeholder="Paste your personal access token..."
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && validateToken()}
                    data-testid="input-git-token"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1/2 -translate-y-1/2"
                    onClick={() => setShowToken(!showToken)}
                    data-testid="button-toggle-token-visibility"
                  >
                    {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <a
                    href={currentProviderInfo.tokenUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary hover:underline flex items-center gap-1"
                    data-testid="link-create-token"
                  >
                    Create a token on {currentProviderInfo.name}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <Button
                    onClick={validateToken}
                    disabled={!tokenInput.trim() || validating}
                    data-testid="button-connect-provider"
                  >
                    {validating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Connecting...
                      </>
                    ) : (
                      "Connect"
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        ) : (
          <>
            <Card className="overflow-visible">
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                      {activeConnection.user?.avatarUrl ? (
                        <img
                          src={activeConnection.user.avatarUrl}
                          alt=""
                          className="w-8 h-8 rounded-full"
                        />
                      ) : (
                        <currentProviderInfo.icon className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground" data-testid="text-connected-user">
                        {activeConnection.user?.name || activeConnection.user?.login || "Connected"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        @{activeConnection.user?.login}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={disconnectProvider}
                    data-testid="button-disconnect-provider"
                  >
                    Disconnect
                  </Button>
                </div>
              </div>
            </Card>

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
                      onClick={loadRepos}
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

            {selectedRepo && (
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
            )}
          </>
        )}
      </div>
    </div>
  );
}
