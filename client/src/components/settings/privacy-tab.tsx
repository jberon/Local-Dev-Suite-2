import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, ShieldCheck, Key, Info } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { DataLocalityDashboard } from "@/components/data-locality-dashboard";

interface PrivacyTabProps {
  isConnected: boolean | null;
  useCloud: boolean;
  primaryProviderName: string;
}

export function PrivacyTab({ isConnected, useCloud, primaryProviderName }: PrivacyTabProps) {
  const [airGapMode, setAirGapMode] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("localforge-air-gap-mode");
    setAirGapMode(stored === "true");
  }, []);

  const handleAirGapToggle = (checked: boolean) => {
    setAirGapMode(checked);
    localStorage.setItem("localforge-air-gap-mode", String(checked));
  };

  return (
    <div className="space-y-4" data-testid="section-privacy">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="w-4 h-4" />
            Air-Gap Mode
          </CardTitle>
          <CardDescription>
            Control whether LocalForge can make external network requests.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <Label htmlFor="air-gap-toggle" className="text-sm font-medium">Air-Gap Mode</Label>
              <p className="text-xs text-muted-foreground">
                Block all external network requests. When enabled, LocalForge operates completely offline with no data leaving your machine.
              </p>
            </div>
            <Switch
              id="air-gap-toggle"
              checked={airGapMode}
              onCheckedChange={handleAirGapToggle}
              data-testid="toggle-air-gap"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="w-4 h-4" />
            Data Locality
          </CardTitle>
          <CardDescription>
            See exactly what data stays local and what may reach the cloud.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataLocalityDashboard airGapMode={airGapMode} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="w-4 h-4" />
            Connection Type
          </CardTitle>
          <CardDescription>
            Information about how your data is being processed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3 p-3 rounded-md border">
            <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : useCloud ? 'bg-amber-500' : 'bg-red-500'}`} />
            <div>
              <p className="text-sm font-medium" data-testid="text-privacy-connection-type">
                {useCloud ? "Cloud Provider" : isConnected ? "Running Locally" : "Not Connected"}
              </p>
              <p className="text-xs text-muted-foreground">
                {useCloud
                  ? `Using ${primaryProviderName} cloud API`
                  : isConnected
                    ? "AI processing happens entirely on your machine"
                    : "No AI connection established"
                }
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="w-4 h-4" />
            Data Handling
          </CardTitle>
          <CardDescription>
            How LocalForge handles your data and code.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-3">
            <div className="flex items-start gap-3 p-3 rounded-md bg-muted/50">
              <ShieldCheck className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium">Local-First Architecture</p>
                <p className="text-xs text-muted-foreground">
                  When using LM Studio, all AI processing runs on your machine. Your code never leaves your computer.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 rounded-md bg-muted/50">
              <Key className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium">API Key Storage</p>
                <p className="text-xs text-muted-foreground">
                  Cloud provider API keys are stored locally in your browser and on the server. They are never shared with third parties.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 rounded-md bg-muted/50">
              <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium">Cloud Provider Usage</p>
                <p className="text-xs text-muted-foreground">
                  When using cloud providers (OpenAI, Anthropic, etc.), your prompts and code are sent to their servers for processing. Review each provider's privacy policy for details.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
