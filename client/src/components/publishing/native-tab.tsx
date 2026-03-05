import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Smartphone,
  Monitor,
  Wifi,
  Download,
  Loader2,
  CheckCircle2,
  Apple,
  ChevronDown,
  ChevronUp,
  Info,
  Store,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type NativeTarget = "capacitor" | "electron" | "pwa";

interface NativeTabProps {
  projectId?: number | string;
  projectName: string;
  hasFiles: boolean;
}

interface TargetInfo {
  id: NativeTarget;
  name: string;
  description: string;
  icon: typeof Smartphone;
  iconColor: string;
  iconBg: string;
  platforms: string[];
  appStoreReady: boolean;
}

const TARGETS: TargetInfo[] = [
  {
    id: "capacitor",
    name: "iOS & Android",
    description: "Build native mobile apps for the App Store and Google Play. Your React app runs inside a native shell with access to device APIs.",
    icon: Smartphone,
    iconColor: "text-blue-500",
    iconBg: "bg-blue-500/10",
    platforms: ["iOS", "Android"],
    appStoreReady: true,
  },
  {
    id: "electron",
    name: "Desktop App",
    description: "Build desktop apps for macOS, Windows, and Linux. Submit to the Mac App Store or distribute directly.",
    icon: Monitor,
    iconColor: "text-purple-500",
    iconBg: "bg-purple-500/10",
    platforms: ["macOS", "Windows", "Linux"],
    appStoreReady: true,
  },
  {
    id: "pwa",
    name: "Progressive Web App",
    description: "Make your app installable from the browser. Works offline with service workers. No app store needed.",
    icon: Wifi,
    iconColor: "text-green-500",
    iconBg: "bg-green-500/10",
    platforms: ["Web"],
    appStoreReady: false,
  },
];

export function NativeTab({ projectId, projectName, hasFiles }: NativeTabProps) {
  const { toast } = useToast();
  const [selectedTarget, setSelectedTarget] = useState<NativeTarget | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const safeName = projectName.toLowerCase().replace(/[^a-z0-9]/g, "_");
  const [appName, setAppName] = useState(projectName);
  const [appId, setAppId] = useState(`com.localforge.${safeName}`);
  const [appVersion, setAppVersion] = useState("1.0.0");

  const handleExport = async (target: NativeTarget) => {
    if (!projectId || !hasFiles) return;

    setIsExporting(true);
    try {
      const response = await fetch(`/api/projects/${projectId}/native-export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target,
          appName,
          appId,
          appVersion,
          includeInPackage: true,
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Export failed");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${safeName}-${target}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      const targetInfo = TARGETS.find(t => t.id === target);
      toast({
        title: "Export complete",
        description: `${targetInfo?.name || target} package downloaded. Follow the included guide to build your native app.`,
      });
    } catch (error: any) {
      toast({
        title: "Export failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Store className="h-4 w-4" />
            Native App Export
          </CardTitle>
          <CardDescription>
            Package your generated app for mobile, desktop, or installable web
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {TARGETS.map((target) => {
            const Icon = target.icon;
            const isSelected = selectedTarget === target.id;

            return (
              <div
                key={target.id}
                className={`p-4 rounded-lg border cursor-pointer transition-all ${
                  isSelected
                    ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                    : "hover:border-muted-foreground/30"
                }`}
                onClick={() => setSelectedTarget(isSelected ? null : target.id)}
                data-testid={`card-target-${target.id}`}
              >
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-md ${target.iconBg} shrink-0`}>
                    <Icon className={`h-5 w-5 ${target.iconColor}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-medium">{target.name}</h4>
                      {target.appStoreReady && (
                        <Badge variant="secondary" className="text-xs">
                          <Apple className="h-3 w-3 mr-1" />
                          App Store Ready
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{target.description}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {target.platforms.map((p) => (
                        <Badge key={p} variant="outline" className="text-xs">
                          {p}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>

                {isSelected && (
                  <div className="mt-4 pt-4 border-t space-y-3">
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleExport(target.id);
                      }}
                      disabled={isExporting || !hasFiles}
                      className="w-full"
                      data-testid={`button-export-${target.id}`}
                    >
                      {isExporting ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Generating {target.name} package...
                        </>
                      ) : (
                        <>
                          <Download className="h-4 w-4 mr-2" />
                          Download {target.name} Package
                        </>
                      )}
                    </Button>

                    <div className="flex items-center gap-2 p-3 rounded-md bg-muted/50">
                      <Info className="h-4 w-4 text-muted-foreground shrink-0" />
                      <p className="text-xs text-muted-foreground">
                        {target.id === "capacitor" && "Includes Capacitor config, native project setup, and App Store publishing guide."}
                        {target.id === "electron" && "Includes Electron main process, preload script, macOS entitlements, and build config."}
                        {target.id === "pwa" && "Includes web manifest, service worker, and offline support setup."}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {!hasFiles && (
            <p className="text-xs text-muted-foreground text-center py-2">
              Generate some code first before exporting as a native app
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader
          className="pb-3 cursor-pointer"
          onClick={() => setShowAdvanced(!showAdvanced)}
          data-testid="toggle-advanced-settings"
        >
          <CardTitle className="text-base flex items-center gap-2">
            <div className="flex-1 flex items-center gap-2">
              App Settings
            </div>
            {showAdvanced ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </CardTitle>
        </CardHeader>
        {showAdvanced && (
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="appName">App Name</Label>
              <Input
                id="appName"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                placeholder="My App"
                data-testid="input-app-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="appId">Bundle Identifier</Label>
              <Input
                id="appId"
                value={appId}
                onChange={(e) => setAppId(e.target.value)}
                placeholder="com.example.myapp"
                data-testid="input-app-id"
              />
              <p className="text-xs text-muted-foreground">
                Reverse-domain identifier used by app stores (e.g. com.yourcompany.appname)
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="appVersion">Version</Label>
              <Input
                id="appVersion"
                value={appVersion}
                onChange={(e) => setAppVersion(e.target.value)}
                placeholder="1.0.0"
                data-testid="input-app-version"
              />
            </div>
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            What's Included
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="space-y-2">
              <h5 className="text-sm font-medium">Every export includes:</h5>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3 w-3 text-green-500 shrink-0" />
                  All your generated source code
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3 w-3 text-green-500 shrink-0" />
                  Native platform configuration files
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3 w-3 text-green-500 shrink-0" />
                  Step-by-step setup and publishing guide
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3 w-3 text-green-500 shrink-0" />
                  Build scripts and dependency list
                </li>
              </ul>
            </div>
            <Separator />
            <p className="text-xs text-muted-foreground">
              Your React code runs unchanged inside the native shell. No code modifications needed — just build and ship.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
