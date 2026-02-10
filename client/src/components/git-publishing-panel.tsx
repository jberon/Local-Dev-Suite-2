import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  ArrowLeft,
  GitBranch,
  Loader2,
  ExternalLink,
  Eye,
  EyeOff,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { useToast } from "@/hooks/use-toast";
import {
  type GitProvider,
  type GitRepo,
  type GitConnection,
  PROVIDERS,
  apiCall,
} from "@/components/git-publishing/types";
import { ProviderSelector } from "@/components/git-publishing/provider-selector";
import { RepoSelector } from "@/components/git-publishing/repo-selector";
import { PublishSection } from "@/components/git-publishing/publish-section";

interface GitPublishingPanelProps {
  onBack: () => void;
  projects: Array<{ id: string; name: string }>;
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

  function disconnectProvider() {
    setConnections((prev) => prev.filter((c) => c.provider !== selectedProvider));
    setRepos([]);
    setSelectedRepo(null);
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
        <ProviderSelector
          selectedProvider={selectedProvider}
          onSelectProvider={setSelectedProvider}
          connections={connections}
        />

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

            <RepoSelector
              activeConnection={activeConnection}
              currentProviderInfo={currentProviderInfo}
              repos={repos}
              setRepos={setRepos}
              selectedRepo={selectedRepo}
              setSelectedRepo={setSelectedRepo}
              loadingRepos={loadingRepos}
              onRefreshRepos={loadRepos}
            />

            {selectedRepo && (
              <PublishSection
                activeConnection={activeConnection}
                selectedRepo={selectedRepo}
                projects={projects}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
