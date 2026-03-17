import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Server,
  Globe,
  CheckCircle2,
  ExternalLink,
  Zap,
  Cloud,
  Rocket,
  Copy,
  Check,
  Loader2,
  Trash2,
  Settings,
  History,
  RefreshCw,
  Eye,
  EyeOff,
  AlertCircle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface DeployTabProps {
  projectId?: number | string;
  projectName?: string;
  hasFiles?: boolean;
}

type DeployProvider = "netlify" | "railway";
type DeployStatus = "pending" | "uploading" | "building" | "deploying" | "live" | "failed";

interface DeploymentRecord {
  id: string;
  projectId: string;
  provider: string;
  status: DeployStatus;
  url: string | null;
  siteId: string | null;
  error: string | null;
  logs: string[];
  createdAt: number;
  updatedAt: number;
}

interface ProviderInfo {
  id: DeployProvider;
  name: string;
  description: string;
  type: string;
}

const DEPLOY_PREFS_KEY = "localforge-deploy-prefs";

function getStoredPrefs(): { provider: DeployProvider; projectName: string } | null {
  try {
    const stored = localStorage.getItem(DEPLOY_PREFS_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return null;
}

function storePrefs(prefs: { provider: DeployProvider; projectName: string }) {
  localStorage.setItem(DEPLOY_PREFS_KEY, JSON.stringify(prefs));
}

const STATUS_CONFIG: Record<DeployStatus, { label: string; color: string; icon: typeof Loader2 }> = {
  pending: { label: "Pending", color: "text-yellow-500", icon: Loader2 },
  uploading: { label: "Uploading", color: "text-blue-500", icon: Loader2 },
  building: { label: "Building", color: "text-blue-500", icon: Loader2 },
  deploying: { label: "Deploying", color: "text-purple-500", icon: Loader2 },
  live: { label: "Live", color: "text-emerald-500", icon: CheckCircle2 },
  failed: { label: "Failed", color: "text-red-500", icon: AlertCircle },
};

export function DeployTab({ projectId, projectName, hasFiles }: DeployTabProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showToken, setShowToken] = useState(false);

  const stored = getStoredPrefs();
  const [provider, setProvider] = useState<DeployProvider>(stored?.provider || "netlify");
  const [apiToken, setApiToken] = useState("");
  const [deployProjectName, setDeployProjectName] = useState(stored?.projectName || projectName || "");

  useEffect(() => {
    if (projectName && !deployProjectName) {
      setDeployProjectName(projectName);
    }
  }, [projectName]);

  const { data: publishStatus, isLoading: isStatusLoading } = useQuery<{
    published: boolean;
    url?: string;
    publishedAt?: number;
    projectName?: string;
  }>({
    queryKey: ["/api/projects", projectId, "publish", "status"],
    queryFn: async () => {
      if (!projectId) return { published: false };
      const res = await fetch(`/api/projects/${projectId}/publish/status`);
      return res.json();
    },
    enabled: !!projectId,
    staleTime: 10_000,
  });

  const { data: deploymentsData, isLoading: deploymentsLoading } = useQuery<{ deployments: DeploymentRecord[] }>({
    queryKey: ["/api/deploy", projectId, "deployments"],
    queryFn: async () => {
      if (!projectId) return { deployments: [] };
      const res = await fetch(`/api/deploy/${projectId}/deployments`);
      return res.json();
    },
    enabled: !!projectId,
    refetchInterval: 5000,
  });

  const { data: providersData } = useQuery<{ providers: ProviderInfo[] }>({
    queryKey: ["/api/deploy/providers"],
  });

  const publishMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/publish`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "publish", "status"] });
      toast({ title: "Published!", description: "Your app is now live at a shareable link." });
    },
    onError: (error: Error) => {
      toast({ title: "Publish failed", description: error.message, variant: "destructive" });
    },
  });

  const unpublishMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/projects/${projectId}/publish`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "publish", "status"] });
      toast({ title: "Unpublished", description: "Your app has been taken offline." });
    },
  });

  const deployMutation = useMutation({
    mutationFn: async () => {
      storePrefs({ provider, projectName: deployProjectName });
      const res = await apiRequest("POST", `/api/deploy/${projectId}/deploy`, {
        provider,
        apiToken,
        projectName: deployProjectName,
      });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/deploy", projectId, "deployments"] });
      toast({ title: "Deployment started!", description: `Deploying to ${provider}...` });
    },
    onError: (error: Error) => {
      toast({ title: "Deploy failed", description: error.message, variant: "destructive" });
    },
  });

  const handleCopyUrl = (url: string, id?: string) => {
    const fullUrl = url.startsWith("http") ? url : `${window.location.origin}${url}`;
    navigator.clipboard.writeText(fullUrl);
    setCopied(id || "publish");
    toast({ title: "Link copied!" });
    setTimeout(() => setCopied(null), 2000);
  };

  const latestDeployment = deploymentsData?.deployments?.[0];
  const deployHistory = deploymentsData?.deployments?.slice(1) || [];
  const isDeploying = latestDeployment &&
    ["pending", "uploading", "building", "deploying"].includes(latestDeployment.status);

  const fullPublishUrl = publishStatus?.url ? `${window.location.origin}${publishStatus.url}` : null;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Rocket className="h-4 w-4" />
            Self-Hosted Publish
          </CardTitle>
          <CardDescription>
            Instantly make your app available at a live URL on this server
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isStatusLoading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              <span className="ml-2 text-sm text-muted-foreground" data-testid="text-publish-loading">Checking publish status...</span>
            </div>
          ) : publishStatus?.published ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  Live
                </Badge>
                <span className="text-xs text-muted-foreground">
                  Published {publishStatus.publishedAt ? new Date(publishStatus.publishedAt).toLocaleString() : ""}
                </span>
              </div>

              <div className="flex items-center gap-2 p-3 rounded-md border bg-muted/30">
                <Globe className="h-4 w-4 text-muted-foreground shrink-0" />
                <code className="text-sm flex-1 truncate" data-testid="text-publish-url">{fullPublishUrl}</code>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleCopyUrl(publishStatus.url!, "publish")}
                  data-testid="button-copy-url"
                >
                  {copied === "publish" ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>

              <div className="flex gap-2">
                <Button asChild className="flex-1" data-testid="button-open-published">
                  <a href={publishStatus.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open Live App
                  </a>
                </Button>
                <Button
                  variant="outline"
                  onClick={() => publishMutation.mutate()}
                  disabled={publishMutation.isPending}
                  data-testid="button-republish"
                >
                  {publishMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => unpublishMutation.mutate()}
                  disabled={unpublishMutation.isPending}
                  data-testid="button-unpublish"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Publish your app to get an instant shareable link served from this server.
              </p>
              <Button
                onClick={() => publishMutation.mutate()}
                disabled={publishMutation.isPending || !projectId || !hasFiles}
                className="w-full"
                size="lg"
                data-testid="button-publish"
              >
                {publishMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Publishing...
                  </>
                ) : (
                  <>
                    <Rocket className="h-4 w-4 mr-2" />
                    Publish Now
                  </>
                )}
              </Button>
              {!hasFiles && (
                <p className="text-xs text-muted-foreground text-center">
                  Generate some code first to publish your app
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Cloud className="h-4 w-4" />
                Cloud Deployment
              </CardTitle>
              <CardDescription>
                Deploy to Netlify or Railway with one click
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowSettings(!showSettings)}
              data-testid="button-toggle-deploy-settings"
            >
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {showSettings && (
            <div className="space-y-3 p-3 rounded-md border bg-muted/20">
              <div className="space-y-2">
                <Label htmlFor="deploy-provider">Provider</Label>
                <Select value={provider} onValueChange={(v) => setProvider(v as DeployProvider)}>
                  <SelectTrigger id="deploy-provider" data-testid="select-deploy-provider">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="netlify">Netlify (Static / Frontend)</SelectItem>
                    <SelectItem value="railway">Railway (Full-Stack)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="deploy-token">API Token</Label>
                <div className="relative">
                  <Input
                    id="deploy-token"
                    type={showToken ? "text" : "password"}
                    placeholder={provider === "netlify" ? "Netlify personal access token" : "Railway API token"}
                    value={apiToken}
                    onChange={(e) => setApiToken(e.target.value)}
                    data-testid="input-deploy-token"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full"
                    onClick={() => setShowToken(!showToken)}
                    data-testid="button-toggle-token-visibility"
                  >
                    {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {provider === "netlify"
                    ? "Get your token at app.netlify.com/user/applications#personal-access-tokens"
                    : "Get your token at railway.app/account/tokens"}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="deploy-project-name">Project Name</Label>
                <Input
                  id="deploy-project-name"
                  placeholder="my-awesome-app"
                  value={deployProjectName}
                  onChange={(e) => setDeployProjectName(e.target.value)}
                  data-testid="input-deploy-project-name"
                />
              </div>
            </div>
          )}

          {latestDeployment && latestDeployment.status === "live" && latestDeployment.url && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  Live on {latestDeployment.provider}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {new Date(latestDeployment.updatedAt).toLocaleString()}
                </span>
              </div>

              <div className="flex items-center gap-2 p-3 rounded-md border bg-muted/30">
                <Globe className="h-4 w-4 text-muted-foreground shrink-0" />
                <code className="text-sm flex-1 truncate" data-testid="text-deploy-url">{latestDeployment.url}</code>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleCopyUrl(latestDeployment.url!, latestDeployment.id)}
                  data-testid="button-copy-deploy-url"
                >
                  {copied === latestDeployment.id ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>

              <div className="flex gap-2">
                <Button asChild className="flex-1" data-testid="button-open-deployed">
                  <a href={latestDeployment.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open Live Site
                  </a>
                </Button>
                <Button
                  variant="outline"
                  onClick={() => deployMutation.mutate()}
                  disabled={deployMutation.isPending || !apiToken}
                  data-testid="button-redeploy"
                >
                  {deployMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          )}

          {isDeploying && latestDeployment && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                <span className="text-sm font-medium">
                  {STATUS_CONFIG[latestDeployment.status]?.label || "Deploying"}...
                </span>
                <Badge variant="secondary" className="text-xs">
                  {latestDeployment.provider}
                </Badge>
              </div>
              <DeployProgressBar status={latestDeployment.status} />
            </div>
          )}

          {latestDeployment?.status === "failed" && (
            <div className="p-3 rounded-md border border-red-500/30 bg-red-500/5">
              <div className="flex items-center gap-2 mb-1">
                <AlertCircle className="h-4 w-4 text-red-500" />
                <span className="text-sm font-medium text-red-500">Deployment Failed</span>
              </div>
              <p className="text-xs text-muted-foreground">{latestDeployment.error || "An error occurred during deployment"}</p>
            </div>
          )}

          {(!latestDeployment || latestDeployment.status === "failed") && (
            <div className="space-y-3">
              {!showSettings && !apiToken && (
                <p className="text-sm text-muted-foreground">
                  Configure your deploy settings to get started. Click the gear icon above to set your provider and API token.
                </p>
              )}
              <Button
                onClick={() => {
                  if (!apiToken) {
                    setShowSettings(true);
                    toast({ title: "Configure first", description: "Add your API token to deploy", variant: "destructive" });
                    return;
                  }
                  deployMutation.mutate();
                }}
                disabled={deployMutation.isPending || !projectId || !hasFiles}
                className="w-full"
                size="lg"
                data-testid="button-deploy-cloud"
              >
                {deployMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Starting Deploy...
                  </>
                ) : (
                  <>
                    <Cloud className="h-4 w-4 mr-2" />
                    Deploy to {provider === "netlify" ? "Netlify" : "Railway"}
                  </>
                )}
              </Button>
              {!hasFiles && (
                <p className="text-xs text-muted-foreground text-center">
                  Generate some code first to deploy your app
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {deployHistory.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <History className="h-4 w-4" />
              Deploy History
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {deployHistory.map((d) => {
                const config = STATUS_CONFIG[d.status] || STATUS_CONFIG.pending;
                const StatusIcon = config.icon;
                return (
                  <div key={d.id} className="flex items-center gap-3 p-2 rounded-md border" data-testid={`deploy-history-${d.id}`}>
                    <StatusIcon className={`h-4 w-4 ${config.color} ${d.status !== "live" && d.status !== "failed" ? "animate-spin" : ""}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium capitalize">{d.provider}</span>
                        <Badge variant="secondary" className="text-xs">{config.label}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {new Date(d.createdAt).toLocaleString()}
                        {d.url && ` • ${d.url}`}
                      </p>
                    </div>
                    {d.url && d.status === "live" && (
                      <Button variant="ghost" size="icon" asChild data-testid={`button-open-deploy-${d.id}`}>
                        <a href={d.url} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function DeployProgressBar({ status }: { status: DeployStatus }) {
  const steps: { key: DeployStatus; label: string }[] = [
    { key: "uploading", label: "Upload" },
    { key: "building", label: "Build" },
    { key: "deploying", label: "Deploy" },
    { key: "live", label: "Live" },
  ];

  const currentIndex = steps.findIndex((s) => s.key === status);

  return (
    <div className="flex items-center gap-1">
      {steps.map((step, i) => {
        const isActive = i === currentIndex;
        const isDone = i < currentIndex;
        return (
          <div key={step.key} className="flex-1">
            <div
              className={`h-1.5 rounded-full transition-colors ${
                isDone ? "bg-emerald-500" : isActive ? "bg-blue-500 animate-pulse" : "bg-muted"
              }`}
            />
            <p className={`text-[10px] mt-1 text-center ${isActive ? "text-blue-500 font-medium" : isDone ? "text-emerald-500" : "text-muted-foreground"}`}>
              {step.label}
            </p>
          </div>
        );
      })}
    </div>
  );
}
