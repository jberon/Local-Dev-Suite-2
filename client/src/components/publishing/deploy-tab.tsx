import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Server,
  Globe,
  CheckCircle2,
  ExternalLink,
  Zap,
  Cloud,
} from "lucide-react";
import { CommandBlock } from "./shared-components";

export function DeployTab() {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Cloud className="h-4 w-4" />
            Deployment Options
          </CardTitle>
          <CardDescription>
            Choose where to deploy your application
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
