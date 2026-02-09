import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  Wifi,
  WifiOff,
  Brain,
  Hammer,
  Cloud,
  Key,
  Eye,
  EyeOff,
  Monitor,
  Shield,
  ShieldCheck,
  Loader2,
  Check,
  X,
  ExternalLink,
  Info,
  Zap,
  GraduationCap,
  Moon,
  Sun,
  Keyboard,
} from "lucide-react";
import { SiOpenai, SiAnthropic, SiGoogle } from "react-icons/si";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/hooks/use-theme";
import { useLLMConnection } from "@/hooks/use-llm-connection";
import type { LLMSettings, DualModelSettings as DualModelSettingsType } from "@shared/schema";

const SETTINGS_STORAGE_KEY = "localforge-llm-settings";
const DUAL_MODEL_STORAGE_KEY = "localforge-dual-model-settings";
const CLOUD_SETTINGS_KEY = "localforge-cloud-settings";

type CloudProvider = "openai" | "anthropic" | "google" | "groq" | "together" | "custom";

interface CloudProviderConfig {
  provider: CloudProvider;
  apiKey: string;
  baseUrl?: string;
  model?: string;
  enabled: boolean;
}

interface CloudSettings {
  useCloud: boolean;
  primaryProvider: CloudProvider;
  providers: Record<CloudProvider, CloudProviderConfig>;
}

const PROVIDER_INFO: Record<CloudProvider, {
  name: string;
  description: string;
  icon: typeof SiOpenai | typeof Cloud;
  defaultBaseUrl: string;
  models: string[];
  docsUrl: string;
}> = {
  openai: {
    name: "OpenAI",
    description: "GPT-4o, GPT-4 Turbo, and other OpenAI models",
    icon: SiOpenai,
    defaultBaseUrl: "https://api.openai.com/v1",
    models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-4", "gpt-3.5-turbo", "o1-preview", "o1-mini"],
    docsUrl: "https://platform.openai.com/api-keys",
  },
  anthropic: {
    name: "Anthropic",
    description: "Claude 3.5 Sonnet, Claude 3 Opus, and other Claude models",
    icon: SiAnthropic,
    defaultBaseUrl: "https://api.anthropic.com/v1",
    models: ["claude-3-5-sonnet-20241022", "claude-3-opus-20240229", "claude-3-sonnet-20240229", "claude-3-haiku-20240307"],
    docsUrl: "https://console.anthropic.com/settings/keys",
  },
  google: {
    name: "Google AI",
    description: "Gemini Pro, Gemini Ultra, and other Google models",
    icon: SiGoogle,
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
    models: ["gemini-1.5-pro", "gemini-1.5-flash", "gemini-pro", "gemini-pro-vision"],
    docsUrl: "https://aistudio.google.com/app/apikey",
  },
  groq: {
    name: "Groq",
    description: "Ultra-fast inference with Llama, Mixtral, and more",
    icon: Cloud,
    defaultBaseUrl: "https://api.groq.com/openai/v1",
    models: ["llama-3.1-70b-versatile", "llama-3.1-8b-instant", "mixtral-8x7b-32768", "gemma2-9b-it"],
    docsUrl: "https://console.groq.com/keys",
  },
  together: {
    name: "Together AI",
    description: "Open source models with fast inference",
    icon: Cloud,
    defaultBaseUrl: "https://api.together.xyz/v1",
    models: ["meta-llama/Llama-3-70b-chat-hf", "mistralai/Mixtral-8x7B-Instruct-v0.1", "codellama/CodeLlama-70b-Instruct-hf"],
    docsUrl: "https://api.together.xyz/settings/api-keys",
  },
  custom: {
    name: "Custom Provider",
    description: "Any OpenAI-compatible API endpoint",
    icon: Cloud,
    defaultBaseUrl: "",
    models: [],
    docsUrl: "",
  },
};

const DEFAULT_CLOUD_SETTINGS: CloudSettings = {
  useCloud: false,
  primaryProvider: "openai",
  providers: {
    openai: { provider: "openai", apiKey: "", enabled: false },
    anthropic: { provider: "anthropic", apiKey: "", enabled: false },
    google: { provider: "google", apiKey: "", enabled: false },
    groq: { provider: "groq", apiKey: "", enabled: false },
    together: { provider: "together", apiKey: "", enabled: false },
    custom: { provider: "custom", apiKey: "", baseUrl: "", enabled: false },
  },
};

type ExperienceLevel = "beginner" | "intermediate" | "advanced";

function loadSettings(): LLMSettings {
  try {
    const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return {
    endpoint: "http://localhost:1234/v1",
    model: "",
    temperature: 0.7,
    useDualModels: true,
    plannerModel: "",
    plannerTemperature: 0.3,
    builderModel: "",
    builderTemperature: 0.5,
    webSearchEnabled: false,
    serperApiKey: "",
    productionMode: true,
  };
}

function loadDualModelSettings(): DualModelSettingsType {
  try {
    const saved = localStorage.getItem(DUAL_MODEL_STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return {
    mode: "auto",
    planner: { endpoint: "http://localhost:1234/v1", model: "", temperature: 0.2 },
    builder: { endpoint: "http://localhost:1234/v1", model: "", temperature: 0.4 },
  };
}

function loadCloudSettings(): CloudSettings {
  try {
    const saved = localStorage.getItem(CLOUD_SETTINGS_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return DEFAULT_CLOUD_SETTINGS;
}

function loadExperienceLevel(): ExperienceLevel {
  try {
    const stored = localStorage.getItem("localforge-experience-level");
    if (stored === "beginner" || stored === "intermediate" || stored === "advanced") return stored;
  } catch {}
  return "beginner";
}

export default function SettingsPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { isDarkMode, toggleTheme } = useTheme();

  const [settings, setSettings] = useState<LLMSettings>(loadSettings);
  const [dualModel, setDualModel] = useState<DualModelSettingsType>(loadDualModelSettings);
  const [cloudSettings, setCloudSettings] = useState<CloudSettings>(loadCloudSettings);
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(loadExperienceLevel);
  const [showApiKeys, setShowApiKeys] = useState<Record<string, boolean>>({});
  const [testingProvider, setTestingProvider] = useState<CloudProvider | null>(null);
  const [testResults, setTestResults] = useState<Record<string, "success" | "error" | null>>({});

  const {
    isConnected,
    loadedModel,
    isChecking,
    checkConnection,
  } = useLLMConnection({
    endpoint: settings.endpoint,
    model: settings.model,
    pollInterval: 0,
  });

  useEffect(() => {
    fetch("/api/llm/cloud-settings")
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data && Object.keys(data).length > 0) {
          setCloudSettings(prev => ({ ...prev, ...data }));
        }
      })
      .catch(() => {});
  }, []);

  const saveConnectionSettings = useCallback(() => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    checkConnection();
    toast({ title: "Connection settings saved", description: "Your LM Studio connection settings have been updated." });
  }, [settings, checkConnection, toast]);

  const saveModelSettings = useCallback(() => {
    localStorage.setItem(DUAL_MODEL_STORAGE_KEY, JSON.stringify(dualModel));
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    toast({ title: "Model settings saved", description: "Planning and building model configurations updated." });
  }, [dualModel, settings, toast]);

  const saveCloudSettings = useCallback(async () => {
    localStorage.setItem(CLOUD_SETTINGS_KEY, JSON.stringify(cloudSettings));
    try {
      await fetch("/api/llm/cloud-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cloudSettings),
      });
      toast({ title: "Cloud settings saved", description: "Cloud provider configurations updated." });
    } catch {
      toast({ title: "Saved locally", description: "Settings saved. They will sync when the server is available." });
    }
  }, [cloudSettings, toast]);

  const saveInterfaceSettings = useCallback(() => {
    localStorage.setItem("localforge-experience-level", experienceLevel);
    toast({ title: "Interface settings saved", description: "Your interface preferences have been updated." });
  }, [experienceLevel, toast]);

  const testCloudConnection = useCallback(async (provider: CloudProvider) => {
    const config = cloudSettings.providers[provider];
    if (!config.apiKey) {
      toast({ title: "Missing API Key", description: `Please enter an API key for ${PROVIDER_INFO[provider].name}`, variant: "destructive" });
      return;
    }
    setTestingProvider(provider);
    setTestResults(prev => ({ ...prev, [provider]: null }));
    try {
      const response = await fetch("/api/llm/test-cloud", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey: config.apiKey,
          baseUrl: config.baseUrl || PROVIDER_INFO[provider].defaultBaseUrl,
          model: config.model,
        }),
      });
      if (response.ok) {
        setTestResults(prev => ({ ...prev, [provider]: "success" }));
        toast({ title: "Connection Successful", description: `Connected to ${PROVIDER_INFO[provider].name}` });
      } else {
        throw new Error("Connection failed");
      }
    } catch {
      setTestResults(prev => ({ ...prev, [provider]: "error" }));
      toast({ title: "Connection Failed", description: `Could not connect to ${PROVIDER_INFO[provider].name}`, variant: "destructive" });
    } finally {
      setTestingProvider(null);
    }
  }, [cloudSettings, toast]);

  const updateCloudProvider = useCallback((provider: CloudProvider, updates: Partial<CloudProviderConfig>) => {
    setCloudSettings(prev => ({
      ...prev,
      providers: {
        ...prev.providers,
        [provider]: { ...prev.providers[provider], ...updates },
      },
    }));
  }, []);

  const toggleApiKeyVisibility = useCallback((provider: string) => {
    setShowApiKeys(prev => ({ ...prev, [provider]: !prev[provider] }));
  }, []);

  const SHORTCUTS = [
    { keys: ["Ctrl/Cmd", "N"], description: "New project" },
    { keys: ["Ctrl/Cmd", "S"], description: "Save project" },
    { keys: ["Ctrl/Cmd", "K"], description: "Command palette" },
    { keys: ["Ctrl/Cmd", ","], description: "Open settings" },
  ];

  return (
    <div className="min-h-screen bg-background" data-testid="settings-page">
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/")}
            data-testid="button-back-to-home"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold" data-testid="text-settings-title">Settings</h1>
            <p className="text-sm text-muted-foreground">Manage your LocalForge configuration</p>
          </div>
        </div>

        <Tabs defaultValue="connection" className="w-full">
          <TabsList className="grid w-full grid-cols-5 mb-6" data-testid="settings-tabs">
            <TabsTrigger value="connection" data-testid="tab-connection">
              <Wifi className="w-4 h-4 mr-2" />
              Connection
            </TabsTrigger>
            <TabsTrigger value="models" data-testid="tab-models">
              <Brain className="w-4 h-4 mr-2" />
              Models
            </TabsTrigger>
            <TabsTrigger value="cloud" data-testid="tab-cloud">
              <Cloud className="w-4 h-4 mr-2" />
              Cloud
            </TabsTrigger>
            <TabsTrigger value="interface" data-testid="tab-interface">
              <Monitor className="w-4 h-4 mr-2" />
              Interface
            </TabsTrigger>
            <TabsTrigger value="privacy" data-testid="tab-privacy">
              <Shield className="w-4 h-4 mr-2" />
              Privacy
            </TabsTrigger>
          </TabsList>

          <TabsContent value="connection" className="space-y-4" data-testid="section-connection">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Wifi className="w-4 h-4" />
                  LM Studio Connection
                </CardTitle>
                <CardDescription>
                  Connect to your local LM Studio server for AI-powered code generation.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="p-3 rounded-md bg-muted/50 border text-sm space-y-2">
                  <p className="font-medium">Quick Setup:</p>
                  <ol className="list-decimal list-inside space-y-1 text-muted-foreground text-xs">
                    <li>Open LM Studio and go to the <strong>Developer</strong> tab</li>
                    <li>Make sure <strong>Status: Running</strong> is enabled</li>
                    <li>Copy the URL shown under "Reachable at:" (usually http://127.0.0.1:1234)</li>
                    <li>Paste it below and add <strong>/v1</strong> at the end</li>
                  </ol>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="settings-endpoint">Server URL</Label>
                  <Input
                    id="settings-endpoint"
                    value={settings.endpoint}
                    onChange={(e) => setSettings(s => ({ ...s, endpoint: e.target.value }))}
                    placeholder="http://127.0.0.1:1234/v1"
                    className="font-mono text-sm"
                    data-testid="input-settings-endpoint"
                  />
                  <p className="text-xs text-muted-foreground">
                    Copy from LM Studio's "Reachable at:" and add <strong>/v1</strong>
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="settings-model">Model</Label>
                  <Input
                    id="settings-model"
                    value={settings.model}
                    onChange={(e) => setSettings(s => ({ ...s, model: e.target.value }))}
                    placeholder="Auto (uses first loaded model)"
                    className="font-mono text-sm"
                    data-testid="input-settings-model"
                  />
                  <p className="text-xs text-muted-foreground">
                    Leave empty to auto-detect the loaded model, or enter a specific model identifier.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="settings-temperature">Temperature</Label>
                    <span className="text-xs text-muted-foreground font-mono" data-testid="text-connection-temperature">{settings.temperature.toFixed(1)}</span>
                  </div>
                  <Slider
                    id="settings-temperature"
                    value={[settings.temperature]}
                    onValueChange={([v]) => setSettings(s => ({ ...s, temperature: v }))}
                    min={0}
                    max={1}
                    step={0.1}
                    data-testid="slider-connection-temperature"
                  />
                  <p className="text-xs text-muted-foreground">
                    Lower values produce more focused output. Higher values increase creativity.
                  </p>
                </div>

                <Separator />

                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
                    <div>
                      <p className="text-sm font-medium" data-testid="text-connection-status">
                        {isConnected ? "Connected" : "Not Connected"}
                      </p>
                      {isConnected && loadedModel && (
                        <p className="text-xs text-muted-foreground" data-testid="text-loaded-model">
                          Model: {loadedModel}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() => checkConnection()}
                      disabled={isChecking}
                      data-testid="button-test-connection"
                    >
                      {isChecking ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : isConnected ? (
                        <Check className="w-4 h-4 mr-2 text-green-500" />
                      ) : (
                        <WifiOff className="w-4 h-4 mr-2" />
                      )}
                      Test Connection
                    </Button>
                    <Button onClick={saveConnectionSettings} data-testid="button-save-connection">
                      Save
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="models" className="space-y-4" data-testid="section-models">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Brain className="w-4 h-4 text-purple-500" />
                    Planning Model
                  </CardTitle>
                  <Badge variant="outline" className="text-purple-500 border-purple-500/30">Reasoning</Badge>
                </div>
                <CardDescription>
                  Used for creating implementation plans. Best with reasoning-focused models.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="planner-endpoint">API Endpoint</Label>
                  <Input
                    id="planner-endpoint"
                    value={dualModel.planner.endpoint}
                    onChange={(e) => setDualModel(d => ({ ...d, planner: { ...d.planner, endpoint: e.target.value } }))}
                    placeholder="http://localhost:1234/v1"
                    className="font-mono text-sm"
                    data-testid="input-settings-planner-endpoint"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="planner-model">Model Name</Label>
                  <Input
                    id="planner-model"
                    value={dualModel.planner.model}
                    onChange={(e) => setDualModel(d => ({ ...d, planner: { ...d.planner, model: e.target.value } }))}
                    placeholder="Leave empty for default"
                    className="font-mono text-sm"
                    data-testid="input-settings-planner-model"
                  />
                  <p className="text-xs text-muted-foreground">Specify a model optimized for reasoning and planning tasks.</p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Temperature</Label>
                    <span className="text-xs text-muted-foreground font-mono" data-testid="text-planner-temperature">{dualModel.planner.temperature.toFixed(2)}</span>
                  </div>
                  <Slider
                    value={[dualModel.planner.temperature]}
                    onValueChange={([v]) => setDualModel(d => ({ ...d, planner: { ...d.planner, temperature: v } }))}
                    min={0}
                    max={1}
                    step={0.05}
                    data-testid="slider-settings-planner-temperature"
                  />
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Info className="w-3 h-3" />
                    Lower values produce more focused, deterministic plans.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Hammer className="w-4 h-4 text-orange-500" />
                    Building Model
                  </CardTitle>
                  <Badge variant="outline" className="text-orange-500 border-orange-500/30">Code Gen</Badge>
                </div>
                <CardDescription>
                  Used for generating code from approved plans. Best with code-focused models.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="builder-endpoint">API Endpoint</Label>
                  <Input
                    id="builder-endpoint"
                    value={dualModel.builder.endpoint}
                    onChange={(e) => setDualModel(d => ({ ...d, builder: { ...d.builder, endpoint: e.target.value } }))}
                    placeholder="http://localhost:1234/v1"
                    className="font-mono text-sm"
                    data-testid="input-settings-builder-endpoint"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="builder-model">Model Name</Label>
                  <Input
                    id="builder-model"
                    value={dualModel.builder.model}
                    onChange={(e) => setDualModel(d => ({ ...d, builder: { ...d.builder, model: e.target.value } }))}
                    placeholder="Leave empty for default"
                    className="font-mono text-sm"
                    data-testid="input-settings-builder-model"
                  />
                  <p className="text-xs text-muted-foreground">Specify a model optimized for code generation tasks.</p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Temperature</Label>
                    <span className="text-xs text-muted-foreground font-mono" data-testid="text-builder-temperature">{dualModel.builder.temperature.toFixed(2)}</span>
                  </div>
                  <Slider
                    value={[dualModel.builder.temperature]}
                    onValueChange={([v]) => setDualModel(d => ({ ...d, builder: { ...d.builder, temperature: v } }))}
                    min={0}
                    max={1}
                    step={0.05}
                    data-testid="slider-settings-builder-temperature"
                  />
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Info className="w-3 h-3" />
                    Slightly higher values allow for more creative code solutions.
                  </p>
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button onClick={saveModelSettings} data-testid="button-save-models">
                Save Model Settings
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="cloud" className="space-y-4" data-testid="section-cloud">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Cloud className="w-4 h-4" />
                    Cloud LLM Providers
                  </CardTitle>
                  <Switch
                    checked={cloudSettings.useCloud}
                    onCheckedChange={(checked) => setCloudSettings(s => ({ ...s, useCloud: checked }))}
                    data-testid="switch-settings-use-cloud"
                  />
                </div>
                <CardDescription>
                  Enable cloud LLM providers instead of local LM Studio for code generation. Cloud providers may incur costs.
                </CardDescription>
              </CardHeader>
            </Card>

            {cloudSettings.useCloud && (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Primary Provider</CardTitle>
                    <CardDescription>Choose which provider to use when cloud LLM is enabled.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Select
                      value={cloudSettings.primaryProvider}
                      onValueChange={(v: CloudProvider) => setCloudSettings(s => ({ ...s, primaryProvider: v }))}
                    >
                      <SelectTrigger data-testid="select-settings-primary-provider">
                        <SelectValue placeholder="Select primary provider" />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(PROVIDER_INFO) as CloudProvider[]).map(p => (
                          <SelectItem key={p} value={p}>{PROVIDER_INFO[p].name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </CardContent>
                </Card>

                {(Object.keys(PROVIDER_INFO) as CloudProvider[]).map(provider => {
                  const info = PROVIDER_INFO[provider];
                  const config = cloudSettings.providers[provider];
                  const Icon = info.icon;
                  const testResult = testResults[provider];

                  return (
                    <Card key={provider}>
                      <CardHeader>
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="flex items-center gap-2 text-base">
                            <Icon className="w-4 h-4" />
                            {info.name}
                            {testResult === "success" && <Check className="w-4 h-4 text-green-500" />}
                            {testResult === "error" && <X className="w-4 h-4 text-red-500" />}
                          </CardTitle>
                          <Switch
                            checked={config.enabled}
                            onCheckedChange={(checked) => updateCloudProvider(provider, { enabled: checked })}
                            data-testid={`switch-settings-${provider}-enabled`}
                          />
                        </div>
                        <CardDescription>{info.description}</CardDescription>
                      </CardHeader>
                      {config.enabled && (
                        <CardContent className="space-y-4">
                          <div className="space-y-2">
                            <Label>API Key</Label>
                            <div className="flex gap-2">
                              <div className="relative flex-1">
                                <Input
                                  type={showApiKeys[provider] ? "text" : "password"}
                                  value={config.apiKey}
                                  onChange={(e) => updateCloudProvider(provider, { apiKey: e.target.value })}
                                  placeholder={`Enter your ${info.name} API key`}
                                  className="pr-10"
                                  data-testid={`input-settings-${provider}-api-key`}
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="absolute right-0 top-0 h-full"
                                  onClick={() => toggleApiKeyVisibility(provider)}
                                  data-testid={`button-toggle-settings-${provider}-key`}
                                >
                                  {showApiKeys[provider] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </Button>
                              </div>
                              <Button
                                variant="outline"
                                onClick={() => testCloudConnection(provider)}
                                disabled={!config.apiKey || testingProvider === provider}
                                data-testid={`button-test-settings-${provider}`}
                              >
                                {testingProvider === provider ? <Loader2 className="w-4 h-4 animate-spin" /> : "Test"}
                              </Button>
                            </div>
                            {info.docsUrl && (
                              <a
                                href={info.docsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-primary hover:underline flex items-center gap-1"
                                data-testid={`link-${provider}-docs`}
                              >
                                Get API Key <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>

                          {provider === "custom" && (
                            <div className="space-y-2">
                              <Label>Base URL</Label>
                              <Input
                                value={config.baseUrl || ""}
                                onChange={(e) => updateCloudProvider(provider, { baseUrl: e.target.value })}
                                placeholder="https://your-api-endpoint.com/v1"
                                data-testid="input-settings-custom-base-url"
                              />
                            </div>
                          )}

                          <div className="space-y-2">
                            <Label>Model</Label>
                            {info.models.length > 0 ? (
                              <Select
                                value={config.model || info.models[0]}
                                onValueChange={(v) => updateCloudProvider(provider, { model: v })}
                              >
                                <SelectTrigger data-testid={`select-settings-${provider}-model`}>
                                  <SelectValue placeholder="Select a model" />
                                </SelectTrigger>
                                <SelectContent>
                                  {info.models.map(m => (
                                    <SelectItem key={m} value={m}>{m}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <Input
                                value={config.model || ""}
                                onChange={(e) => updateCloudProvider(provider, { model: e.target.value })}
                                placeholder="Enter model name"
                                data-testid={`input-settings-${provider}-model`}
                              />
                            )}
                          </div>
                        </CardContent>
                      )}
                    </Card>
                  );
                })}
              </>
            )}

            <div className="flex justify-end">
              <Button onClick={saveCloudSettings} data-testid="button-save-cloud">
                Save Cloud Settings
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="interface" className="space-y-4" data-testid="section-interface">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <GraduationCap className="w-4 h-4" />
                  Experience Level
                </CardTitle>
                <CardDescription>
                  Control which features are visible. Higher levels unlock more advanced tools.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {(["beginner", "intermediate", "advanced"] as const).map(lvl => (
                  <div
                    key={lvl}
                    className={`flex items-center justify-between gap-4 p-3 rounded-md border cursor-pointer hover-elevate ${experienceLevel === lvl ? 'border-primary bg-primary/5' : ''}`}
                    onClick={() => setExperienceLevel(lvl)}
                    data-testid={`option-level-${lvl}`}
                  >
                    <div>
                      <p className="text-sm font-medium capitalize">{lvl}</p>
                      <p className="text-xs text-muted-foreground">
                        {lvl === "beginner" && "Essential features only - prompt, preview, deploy"}
                        {lvl === "intermediate" && "Planning, file explorer, testing, dream team"}
                        {lvl === "advanced" && "All features unlocked - intelligence, parallel execution"}
                      </p>
                    </div>
                    {experienceLevel === lvl && <Check className="w-4 h-4 text-primary" />}
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  {isDarkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                  Appearance
                </CardTitle>
                <CardDescription>
                  Toggle between light and dark mode for the interface.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium" data-testid="text-current-theme">
                      {isDarkMode ? "Dark Mode" : "Light Mode"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {isDarkMode ? "Using dark color scheme" : "Using light color scheme"}
                    </p>
                  </div>
                  <Switch
                    checked={isDarkMode}
                    onCheckedChange={toggleTheme}
                    data-testid="switch-settings-dark-mode"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Keyboard className="w-4 h-4" />
                  Keyboard Shortcuts
                </CardTitle>
                <CardDescription>
                  Quick access keys to speed up your workflow.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {SHORTCUTS.map((shortcut, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-4 py-1.5" data-testid={`shortcut-row-${idx}`}>
                      <span className="text-sm text-muted-foreground">{shortcut.description}</span>
                      <div className="flex items-center gap-1">
                        {shortcut.keys.map((key, kidx) => (
                          <span key={kidx}>
                            <Badge variant="secondary" className="font-mono text-xs">{key}</Badge>
                            {kidx < shortcut.keys.length - 1 && <span className="text-xs text-muted-foreground mx-0.5">+</span>}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button onClick={saveInterfaceSettings} data-testid="button-save-interface">
                Save Interface Settings
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="privacy" className="space-y-4" data-testid="section-privacy">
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
                  <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : cloudSettings.useCloud ? 'bg-amber-500' : 'bg-red-500'}`} />
                  <div>
                    <p className="text-sm font-medium" data-testid="text-privacy-connection-type">
                      {cloudSettings.useCloud ? "Cloud Provider" : isConnected ? "Running Locally" : "Not Connected"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {cloudSettings.useCloud
                        ? `Using ${PROVIDER_INFO[cloudSettings.primaryProvider].name} cloud API`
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
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
