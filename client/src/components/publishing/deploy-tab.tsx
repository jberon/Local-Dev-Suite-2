import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
} from "lucide-react";
import { CommandBlock } from "./shared-components";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface DeployTabProps {
  projectId?: number | string;
  projectName?: string;
  hasFiles?: boolean;
}

export function DeployTab({ projectId, projectName, hasFiles }: DeployTabProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);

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

  const publishMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/publish`);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "publish", "status"] });
      toast({ title: "Published!", description: "Your app is now live." });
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

  const handleCopyUrl = () => {
    if (publishStatus?.url) {
      const fullUrl = `${window.location.origin}${publishStatus.url}`;
      navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      toast({ title: "Link copied!" });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const fullPublishUrl = publishStatus?.url ? `${window.location.origin}${publishStatus.url}` : null;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Rocket className="h-4 w-4" />
            One-Click Publish
          </CardTitle>
          <CardDescription>
            Instantly make your app available at a live URL
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isStatusLoading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              <span className="ml-2 text-sm text-muted-foreground">Checking publish status...</span>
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
                  onClick={handleCopyUrl}
                  data-testid="button-copy-url"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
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
                  {publishMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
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
                Publish your generated app to get an instant shareable link. Your app will be bundled into a standalone page anyone can view.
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
          <CardTitle className="text-base flex items-center gap-2">
            <Cloud className="h-4 w-4" />
            External Deployment
          </CardTitle>
          <CardDescription>
            Deploy to your own server or cloud platform
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3">
            <div className="p-4 rounded-md border hover-elevate">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 rounded bg-blue-500/10">
                  <Server className="h-4 w-4 text-blue-500" />
                </div>
                <div>
                  <h4 className="font-medium">Self-Hosted (Recommended)</h4>
                  <p className="text-sm text-muted-foreground">Run on your own server with Docker</p>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                <CommandBlock command="scp -r ./project user@your-server:~/" />
                <CommandBlock command="ssh user@your-server 'cd project && docker-compose up -d'" />
              </div>
            </div>

            <div className="p-4 rounded-md border hover-elevate">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 rounded bg-purple-500/10">
                  <Zap className="h-4 w-4 text-purple-500" />
                </div>
                <div>
                  <h4 className="font-medium">Cloud Platforms</h4>
                  <p className="text-sm text-muted-foreground">One-click deploy to popular services</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                <Button variant="outline" size="sm" asChild data-testid="link-railway">
                  <a href="https://railway.app" target="_blank" rel="noopener noreferrer">
                    Railway
                    <ExternalLink className="h-3 w-3 ml-1" />
                  </a>
                </Button>
                <Button variant="outline" size="sm" asChild data-testid="link-render">
                  <a href="https://render.com" target="_blank" rel="noopener noreferrer">
                    Render
                    <ExternalLink className="h-3 w-3 ml-1" />
                  </a>
                </Button>
                <Button variant="outline" size="sm" asChild data-testid="link-flyio">
                  <a href="https://fly.io" target="_blank" rel="noopener noreferrer">
                    Fly.io
                    <ExternalLink className="h-3 w-3 ml-1" />
                  </a>
                </Button>
                <Button variant="outline" size="sm" asChild data-testid="link-digitalocean">
                  <a href="https://www.digitalocean.com/products/app-platform" target="_blank" rel="noopener noreferrer">
                    DigitalOcean
                    <ExternalLink className="h-3 w-3 ml-1" />
                  </a>
                </Button>
              </div>
            </div>

            <div className="p-4 rounded-md border hover-elevate">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 rounded bg-green-500/10">
                  <Globe className="h-4 w-4 text-green-500" />
                </div>
                <div>
                  <h4 className="font-medium">Static Hosting (Frontend Only)</h4>
                  <p className="text-sm text-muted-foreground">For frontend-only projects</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                <Button variant="outline" size="sm" asChild data-testid="link-vercel">
                  <a href="https://vercel.com" target="_blank" rel="noopener noreferrer">
                    Vercel
                    <ExternalLink className="h-3 w-3 ml-1" />
                  </a>
                </Button>
                <Button variant="outline" size="sm" asChild data-testid="link-netlify">
                  <a href="https://netlify.com" target="_blank" rel="noopener noreferrer">
                    Netlify
                    <ExternalLink className="h-3 w-3 ml-1" />
                  </a>
                </Button>
                <Button variant="outline" size="sm" asChild data-testid="link-cloudflare">
                  <a href="https://pages.cloudflare.com" target="_blank" rel="noopener noreferrer">
                    Cloudflare Pages
                    <ExternalLink className="h-3 w-3 ml-1" />
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            Deployment Checklist
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[
              { label: "Environment variables configured", desc: "Set all required secrets" },
              { label: "Database provisioned", desc: "PostgreSQL instance ready" },
              { label: "Domain configured", desc: "Point your domain to the server" },
              { label: "SSL/TLS enabled", desc: "HTTPS for secure connections" },
            ].map((item, i) => (
              <label key={i} className="flex items-start gap-3 p-2 rounded hover-elevate cursor-pointer">
                <input type="checkbox" className="rounded mt-0.5" data-testid={`checkbox-deploy-${i}`} />
                <div>
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </div>
              </label>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
