import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Settings, RefreshCw, Check, X, Loader2, Brain, Code, Globe, Eye, EyeOff, Cloud } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { CloudLLMSettings, type CloudLLMSettings as CloudLLMSettingsType, DEFAULT_CLOUD_LLM_SETTINGS } from "@/components/cloud-llm-settings";
import type { LLMSettings } from "@shared/schema";

interface ModelsResponse {
  success: boolean;
  models?: string[];
  error?: string;
}

interface SettingsDialogProps {
  settings: LLMSettings;
  onUpdateSettings: (settings: LLMSettings) => void;
}

export function SettingsDialog({ settings, onUpdateSettings }: SettingsDialogProps) {
  const queryClient = useQueryClient();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tempSettings, setTempSettings] = useState(settings);
  const [debouncedEndpoint, setDebouncedEndpoint] = useState(settings.endpoint);
  const [showApiKey, setShowApiKey] = useState(false);
  const [cloudSettings, setCloudSettings] = useState<CloudLLMSettingsType>(DEFAULT_CLOUD_LLM_SETTINGS);

  useEffect(() => {
    setTempSettings(settings);
    setDebouncedEndpoint(settings.endpoint);
  }, [settings]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedEndpoint(tempSettings.endpoint);
    }, 500);
    return () => clearTimeout(timer);
  }, [tempSettings.endpoint]);

  const { data: modelsData, isLoading: isLoadingModels, refetch: refetchModels } = useQuery<ModelsResponse>({
    queryKey: ["/api/llm/models", debouncedEndpoint],
    queryFn: async () => {
      const response = await fetch(`/api/llm/models?endpoint=${encodeURIComponent(debouncedEndpoint)}`);
      return response.json();
    },
    enabled: settingsOpen,
    staleTime: 30000,
    refetchOnWindowFocus: false,
  });

  const availableModels = modelsData?.models || [];
  const connectionStatus = isLoadingModels ? "checking" : modelsData?.success ? "connected" : "disconnected";

  useEffect(() => {
    if (connectionStatus === "connected" && tempSettings.model && !availableModels.includes(tempSettings.model)) {
      setTempSettings(prev => ({ ...prev, model: "" }));
    }
  }, [availableModels, connectionStatus, tempSettings.model]);

  const handleEndpointChange = (endpoint: string) => {
    setTempSettings({ ...tempSettings, endpoint });
  };

  const handleRefreshConnection = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/llm/models", debouncedEndpoint] });
    refetchModels();
  };

  const handleSaveSettings = () => {
    onUpdateSettings(tempSettings);
    setSettingsOpen(false);
  };

  return (
    <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          className="w-full justify-start gap-2 h-9"
          data-testid="button-settings"
        >
          <Settings className="h-4 w-4" />
          <span className="text-sm">Settings</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            LM Studio Connection
          </DialogTitle>
          <DialogDescription>
            Connect to your local LM Studio server to generate apps.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-5 py-4">
          {connectionStatus === "disconnected" && (
            <div className="p-3 rounded-lg bg-muted/50 border text-sm space-y-2">
              <p className="font-medium">Quick Setup:</p>
              <ol className="list-decimal list-inside space-y-1 text-muted-foreground text-xs">
                <li>Open LM Studio and go to the <strong>Developer</strong> tab</li>
                <li>Make sure <strong>Status: Running</strong> is enabled</li>
                <li>Copy the URL shown under "Reachable at:" (usually http://127.0.0.1:1234)</li>
                <li>Paste it below and add <strong>/v1</strong> at the end</li>
              </ol>
            </div>
          )}
          
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Label htmlFor="endpoint">Server URL</Label>
              <div className="flex items-center gap-2">
                {connectionStatus === "checking" && (
                  <Badge variant="outline" className="gap-1 text-xs">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Checking...
                  </Badge>
                )}
                {connectionStatus === "connected" && (
                  <Badge variant="outline" className="gap-1 text-xs text-green-600 border-green-500/50">
                    <Check className="h-3 w-3" />
                    Connected
                  </Badge>
                )}
                {connectionStatus === "disconnected" && (
                  <Badge variant="outline" className="gap-1 text-xs text-red-600 border-red-500/50">
                    <X className="h-3 w-3" />
                    Not Connected
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <Input
                id="endpoint"
                value={tempSettings.endpoint}
                onChange={(e) => handleEndpointChange(e.target.value)}
                placeholder="http://127.0.0.1:1234/v1"
                data-testid="input-endpoint"
                className="flex-1 font-mono text-sm"
              />
              <Button
                variant="outline"
                size="icon"
                onClick={handleRefreshConnection}
                disabled={isLoadingModels}
                data-testid="button-refresh-connection"
                title="Test connection"
              >
                <RefreshCw className={`h-4 w-4 ${isLoadingModels ? 'animate-spin' : ''}`} />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Copy from LM Studio's "Reachable at:" and add <strong>/v1</strong>
            </p>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border">
            <div className="flex items-center gap-2">
              <div className="flex gap-1">
                <Brain className="h-4 w-4 text-violet-500" />
                <Code className="h-4 w-4 text-blue-500" />
              </div>
              <div>
                <Label className="text-sm font-medium">Dual Model Mode</Label>
                <p className="text-xs text-muted-foreground">Use separate models for planning and building</p>
              </div>
            </div>
            <Button
              variant={tempSettings.useDualModels ? "default" : "outline"}
              size="sm"
              onClick={() => setTempSettings({ 
                ...tempSettings, 
                useDualModels: !tempSettings.useDualModels,
                plannerModel: tempSettings.plannerModel || tempSettings.model,
                builderModel: tempSettings.builderModel || tempSettings.model,
              })}
              data-testid="button-toggle-dual-models"
            >
              {tempSettings.useDualModels ? "On" : "Off"}
            </Button>
          </div>

          {!tempSettings.useDualModels ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="model">Model (API Identifier)</Label>
                {availableModels.length > 0 ? (
                  <Select
                    value={tempSettings.model || "auto"}
                    onValueChange={(value) => setTempSettings({ ...tempSettings, model: value === "auto" ? "" : value })}
                  >
                    <SelectTrigger data-testid="select-model">
                      <SelectValue placeholder="Select a model" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto (use first loaded model)</SelectItem>
                      {availableModels.map((model) => (
                        <SelectItem key={model} value={model}>
                          {model}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id="model"
                    value={tempSettings.model}
                    onChange={(e) => setTempSettings({ ...tempSettings, model: e.target.value })}
                    placeholder="e.g. openai/gpt-oss-20b"
                    data-testid="input-model"
                    className="font-mono text-sm"
                  />
                )}
                <p className="text-xs text-muted-foreground">
                  {availableModels.length > 0 
                    ? `${availableModels.length} model${availableModels.length === 1 ? '' : 's'} loaded in LM Studio`
                    : "Find the API Model Identifier in LM Studio's model info panel"}
                </p>
              </div>

            </>
          ) : (
            <>
              <div className="space-y-3 p-3 rounded-lg border bg-violet-500/5 border-violet-500/20">
                <div className="flex items-center gap-2">
                  <Brain className="h-4 w-4 text-violet-500" />
                  <Label className="text-sm font-medium">Reasoning Model (Planner)</Label>
                </div>
                <p className="text-xs text-muted-foreground -mt-1">
                  System architect and strategist. Handles planning, decomposition, and constraints.
                </p>
                <p className="text-xs text-violet-500/80 -mt-1">
                  Recommended: Ministral 3 14B Reasoning
                </p>
                {availableModels.length > 0 ? (
                  <Select
                    value={tempSettings.plannerModel || "auto"}
                    onValueChange={(value) => setTempSettings({ ...tempSettings, plannerModel: value === "auto" ? "" : value })}
                  >
                    <SelectTrigger data-testid="select-planner-model">
                      <SelectValue placeholder="Select planner model" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto (use first loaded model)</SelectItem>
                      {availableModels.map((model) => (
                        <SelectItem key={model} value={model}>{model}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={tempSettings.plannerModel}
                    onChange={(e) => setTempSettings({ ...tempSettings, plannerModel: e.target.value })}
                    placeholder="e.g. ministral-3-14b-reasoning"
                    className="font-mono text-sm"
                  />
                )}
              </div>

              <div className="space-y-3 p-3 rounded-lg border bg-blue-500/5 border-blue-500/20">
                <div className="flex items-center gap-2">
                  <Code className="h-4 w-4 text-blue-500" />
                  <Label className="text-sm font-medium">Coding Model (Builder)</Label>
                </div>
                <p className="text-xs text-muted-foreground -mt-1">
                  Code generator and implementer. Executes plans with production-ready output.
                </p>
                <p className="text-xs text-blue-500/80 -mt-1">
                  Recommended: Qwen3 Coder 30B or Qwen2.5 Coder 14B
                </p>
                {availableModels.length > 0 ? (
                  <Select
                    value={tempSettings.builderModel || "auto"}
                    onValueChange={(value) => setTempSettings({ ...tempSettings, builderModel: value === "auto" ? "" : value })}
                  >
                    <SelectTrigger data-testid="select-builder-model">
                      <SelectValue placeholder="Select builder model" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto (use first loaded model)</SelectItem>
                      {availableModels.map((model) => (
                        <SelectItem key={model} value={model}>{model}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={tempSettings.builderModel}
                    onChange={(e) => setTempSettings({ ...tempSettings, builderModel: e.target.value })}
                    placeholder="e.g. qwen3-coder-30b"
                    className="font-mono text-sm"
                  />
                )}
              </div>
            </>
          )}

          <div className="space-y-4 pt-4 border-t">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-emerald-500" />
              <Label className="text-sm font-medium">Web Search (Serper.dev)</Label>
            </div>
            <p className="text-xs text-muted-foreground -mt-2">
              Enable web search to get up-to-date information for questions about current events, prices, or live data.
            </p>

            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border">
              <div>
                <Label className="text-sm font-medium">Enable Web Search</Label>
                <p className="text-xs text-muted-foreground">
                  When enabled, the AI will search the web when it needs current information
                </p>
              </div>
              <Switch
                checked={tempSettings.webSearchEnabled ?? false}
                onCheckedChange={(checked) => setTempSettings({ ...tempSettings, webSearchEnabled: checked })}
                data-testid="switch-web-search"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="serper-api-key">Serper.dev API Key</Label>
              <div className="relative">
                <Input
                  id="serper-api-key"
                  type={showApiKey ? "text" : "password"}
                  value={tempSettings.serperApiKey ?? ""}
                  onChange={(e) => setTempSettings({ ...tempSettings, serperApiKey: e.target.value })}
                  placeholder="Enter your Serper.dev API key"
                  data-testid="input-serper-api-key"
                  className="font-mono text-sm pr-10"
                />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowApiKey(!showApiKey)}
                  data-testid="button-toggle-api-key-visibility"
                >
                  {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                Get your free API key at{" "}
                <a
                  href="https://serper.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  serper.dev
                </a>
                . Stored locally on this machine.
              </p>
            </div>
          </div>

          <Separator className="my-4" />

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Cloud className="h-4 w-4 text-blue-500" />
              <Label className="text-sm font-medium">Cloud LLM Providers</Label>
            </div>
            <p className="text-xs text-muted-foreground">
              Connect to cloud LLM providers like OpenAI, Anthropic, Google, Groq, or Together AI as an alternative to local LM Studio.
            </p>
            <CloudLLMSettings
              settings={cloudSettings}
              onSettingsChange={setCloudSettings}
            />
          </div>

        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setSettingsOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSaveSettings} data-testid="button-save-settings">
            Save Settings
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
