import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Wifi, Brain, Cloud, Monitor, Shield, Cpu } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/hooks/use-theme";
import { useLLMConnection } from "@/hooks/use-llm-connection";
import { llmSettingsSchema, dualModelSettingsSchema } from "@shared/schema";
import type { LLMSettings, DualModelSettings as DualModelSettingsType } from "@shared/schema";
import { ConnectionTab } from "@/components/settings/connection-tab";
import { ModelsTab } from "@/components/settings/models-tab";
import { CloudTab, PROVIDER_INFO, DEFAULT_CLOUD_SETTINGS } from "@/components/settings/cloud-tab";
import type { CloudProvider, CloudProviderConfig, CloudSettings } from "@/components/settings/cloud-tab";
import { InterfaceTab } from "@/components/settings/interface-tab";
import { PrivacyTab } from "@/components/settings/privacy-tab";
import { HardwareTab } from "@/components/settings/hardware-tab";

const SETTINGS_STORAGE_KEY = "localforge-llm-settings";
const DUAL_MODEL_STORAGE_KEY = "localforge-dual-model-settings";
const CLOUD_SETTINGS_KEY = "localforge-cloud-settings";

const cloudProviderSchema = z.enum(["openai", "anthropic", "google", "groq", "together", "custom"]);

const cloudProviderConfigSchema = z.object({
  provider: cloudProviderSchema,
  apiKey: z.string(),
  baseUrl: z.string().optional(),
  model: z.string().optional(),
  enabled: z.boolean(),
});

const cloudSettingsSchema = z.object({
  useCloud: z.boolean(),
  primaryProvider: cloudProviderSchema,
  providers: z.record(cloudProviderSchema, cloudProviderConfigSchema),
});

type ExperienceLevel = "beginner" | "intermediate" | "advanced";

const defaultSettings: LLMSettings = {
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

const defaultDualModelSettings: DualModelSettingsType = {
  mode: "auto",
  planner: { endpoint: "http://localhost:1234/v1", model: "", temperature: 0.2 },
  builder: { endpoint: "http://localhost:1234/v1", model: "", temperature: 0.4 },
};

function loadSettings(): LLMSettings {
  try {
    const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      const result = llmSettingsSchema.safeParse(parsed);
      if (result.success) return result.data;
    }
  } catch {}
  return defaultSettings;
}

function loadDualModelSettings(): DualModelSettingsType {
  try {
    const saved = localStorage.getItem(DUAL_MODEL_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      const result = dualModelSettingsSchema.safeParse(parsed);
      if (result.success) return result.data;
    }
  } catch {}
  return defaultDualModelSettings;
}

function loadCloudSettings(): CloudSettings {
  try {
    const saved = localStorage.getItem(CLOUD_SETTINGS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      const result = cloudSettingsSchema.safeParse(parsed);
      if (result.success) return result.data as CloudSettings;
    }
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

function isFeatureAvailable(feature: string, level: ExperienceLevel): boolean {
  const SETTINGS_FEATURE_LEVELS: Record<string, string> = {
    "settings-hardware": "intermediate",
    "settings-cloud": "intermediate",
    "settings-models": "intermediate",
    "settings-privacy": "advanced",
  };
  const LEVEL_RANK: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };
  const requiredLevel = SETTINGS_FEATURE_LEVELS[feature];
  if (!requiredLevel) return true;
  return (LEVEL_RANK[level] || 0) >= (LEVEL_RANK[requiredLevel] || 0);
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
          <TabsList className="grid w-full mb-6" style={{ gridTemplateColumns: `repeat(${2 + (isFeatureAvailable("settings-models", experienceLevel) ? 1 : 0) + (isFeatureAvailable("settings-hardware", experienceLevel) ? 1 : 0) + (isFeatureAvailable("settings-cloud", experienceLevel) ? 1 : 0) + (isFeatureAvailable("settings-privacy", experienceLevel) ? 1 : 0)}, minmax(0, 1fr))` }} data-testid="settings-tabs">
            <TabsTrigger value="connection" data-testid="tab-connection">
              <Wifi className="w-4 h-4 mr-2" />
              Connection
            </TabsTrigger>
            {isFeatureAvailable("settings-models", experienceLevel) && (
              <TabsTrigger value="models" data-testid="tab-models">
                <Brain className="w-4 h-4 mr-2" />
                Models
              </TabsTrigger>
            )}
            {isFeatureAvailable("settings-hardware", experienceLevel) && (
              <TabsTrigger value="hardware" data-testid="tab-hardware">
                <Cpu className="w-4 h-4 mr-2" />
                Hardware
              </TabsTrigger>
            )}
            {isFeatureAvailable("settings-cloud", experienceLevel) && (
              <TabsTrigger value="cloud" data-testid="tab-cloud">
                <Cloud className="w-4 h-4 mr-2" />
                Cloud
              </TabsTrigger>
            )}
            <TabsTrigger value="interface" data-testid="tab-interface">
              <Monitor className="w-4 h-4 mr-2" />
              Interface
            </TabsTrigger>
            {isFeatureAvailable("settings-privacy", experienceLevel) && (
              <TabsTrigger value="privacy" data-testid="tab-privacy">
                <Shield className="w-4 h-4 mr-2" />
                Privacy
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="connection">
            <ConnectionTab
              settings={settings}
              setSettings={setSettings}
              isConnected={isConnected}
              loadedModel={loadedModel}
              isChecking={isChecking}
              checkConnection={checkConnection}
              saveConnectionSettings={saveConnectionSettings}
            />
          </TabsContent>

          {isFeatureAvailable("settings-models", experienceLevel) && (
            <TabsContent value="models">
              <ModelsTab
                dualModel={dualModel}
                setDualModel={setDualModel}
                saveModelSettings={saveModelSettings}
              />
            </TabsContent>
          )}

          {isFeatureAvailable("settings-hardware", experienceLevel) && (
            <TabsContent value="hardware">
              <HardwareTab
                endpoint={dualModel.planner.endpoint || settings.endpoint}
                onApplyRecommended={(rec) => {
                  setDualModel(prev => {
                    const updated = {
                      ...prev,
                      planner: { ...prev.planner, model: rec.plannerModel, temperature: rec.plannerTemperature },
                      builder: { ...prev.builder, model: rec.builderModel, temperature: rec.builderTemperature },
                    };
                    localStorage.setItem(DUAL_MODEL_STORAGE_KEY, JSON.stringify(updated));
                    return updated;
                  });
                  toast({ title: "Recommended settings applied", description: `Planner: ${rec.plannerModel} · Builder: ${rec.builderModel}` });
                }}
              />
            </TabsContent>
          )}

          {isFeatureAvailable("settings-cloud", experienceLevel) && (
            <TabsContent value="cloud">
              <CloudTab
                cloudSettings={cloudSettings}
                setCloudSettings={setCloudSettings}
                showApiKeys={showApiKeys}
                toggleApiKeyVisibility={toggleApiKeyVisibility}
                testingProvider={testingProvider}
                testResults={testResults}
                testCloudConnection={testCloudConnection}
                updateCloudProvider={updateCloudProvider}
                saveCloudSettings={saveCloudSettings}
              />
            </TabsContent>
          )}

          <TabsContent value="interface">
            <InterfaceTab
              experienceLevel={experienceLevel}
              setExperienceLevel={setExperienceLevel}
              isDarkMode={isDarkMode}
              toggleTheme={toggleTheme}
              saveInterfaceSettings={saveInterfaceSettings}
            />
          </TabsContent>

          {isFeatureAvailable("settings-privacy", experienceLevel) && (
            <TabsContent value="privacy">
              <PrivacyTab
                isConnected={isConnected}
                useCloud={cloudSettings.useCloud}
                primaryProviderName={PROVIDER_INFO[cloudSettings.primaryProvider].name}
              />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
}
