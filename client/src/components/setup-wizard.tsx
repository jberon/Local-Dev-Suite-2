import { useState, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck, Cpu, Zap, Loader2, CheckCircle2, XCircle, ArrowRight, Sparkles } from "lucide-react";

interface SetupWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: () => void;
}

type ConnectionStatus = "idle" | "checking" | "connected" | "failed";

interface ModelInfo {
  id: string;
  size: "small" | "medium" | "large" | "unknown";
  isCoder: boolean;
}

function detectSize(name: string): "small" | "medium" | "large" | "unknown" {
  const lower = name.toLowerCase();
  if (/\b(30b|33b|34b|40b|65b|70b|72b|120b|180b|405b)\b/.test(lower)) return "large";
  if (/\b(13b|14b|15b|20b|22b|27b)\b/.test(lower)) return "medium";
  if (/\b(1b|1\.5b|3b|4b|6b|7b|8b|9b)\b/.test(lower)) return "small";
  return "unknown";
}

function scoreModel(m: ModelInfo): number {
  let score = 0;
  if (m.isCoder) score += 100;
  if (m.size === "large") score += 30;
  else if (m.size === "medium") score += 20;
  else if (m.size === "small") score += 10;
  return score;
}

function getRecommendedIndex(models: ModelInfo[]): number {
  if (models.length === 0) return -1;
  let best = 0;
  let bestScore = scoreModel(models[0]);
  for (let i = 1; i < models.length; i++) {
    const s = scoreModel(models[i]);
    if (s > bestScore) {
      bestScore = s;
      best = i;
    }
  }
  return best;
}

export function SetupWizard({ open, onOpenChange, onComplete }: SetupWizardProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [endpoint, setEndpoint] = useState("http://localhost:1234/v1");
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("idle");
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);

  const testConnection = useCallback(async () => {
    setConnectionStatus("checking");
    try {
      const res = await fetch(`/api/llm/models?endpoint=${encodeURIComponent(endpoint)}`);
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      const modelList: ModelInfo[] = (data.models || data.data || []).map((m: any) => {
        const id = typeof m === "string" ? m : m.id || m.name || "";
        const lower = id.toLowerCase();
        return {
          id,
          size: detectSize(id),
          isCoder: lower.includes("code") || lower.includes("coder"),
        };
      });
      setModels(modelList);
      setConnectionStatus(modelList.length > 0 ? "connected" : "connected");
    } catch {
      setConnectionStatus("failed");
      setModels([]);
    }
  }, [endpoint]);

  const handleStartBuilding = useCallback(() => {
    const settings = {
      endpoint,
      model: selectedModel || "",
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
    localStorage.setItem("localforge-llm-settings", JSON.stringify(settings));
    localStorage.setItem("onboarding-complete", "true");
    onComplete();
  }, [endpoint, selectedModel, onComplete]);

  const recommendedIndex = getRecommendedIndex(models);

  const stepIndicators = (
    <div className="flex items-center justify-center gap-2 mb-6">
      {[0, 1, 2, 3].map((step) => (
        <div
          key={step}
          className={`w-2.5 h-2.5 rounded-full transition-colors ${
            step <= currentStep
              ? "bg-primary"
              : "border border-muted-foreground/40"
          }`}
          data-testid={`step-indicator-${step}`}
        />
      ))}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="setup-wizard-dialog">
        {stepIndicators}

        {currentStep === 0 && (
          <div className="space-y-6">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Sparkles className="w-5 h-5" />
                Welcome to LocalForge
              </DialogTitle>
              <DialogDescription>
                Your private AI-powered app builder. Let's get you set up in under a minute.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 shrink-0 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">100% Private</p>
                  <p className="text-xs text-muted-foreground">Your code never leaves your machine</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Cpu className="w-5 h-5 shrink-0 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Local AI</p>
                  <p className="text-xs text-muted-foreground">Powered by your own hardware</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Zap className="w-5 h-5 shrink-0 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Fast iteration</p>
                  <p className="text-xs text-muted-foreground">Generate, test, and refine instantly</p>
                </div>
              </div>
            </div>

            <Button
              className="w-full"
              onClick={() => setCurrentStep(1)}
              data-testid="button-get-started"
            >
              Get Started
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        )}

        {currentStep === 1 && (
          <div className="space-y-6">
            <DialogHeader>
              <DialogTitle>Connect to LM Studio</DialogTitle>
              <DialogDescription>
                Enter your LM Studio endpoint URL to connect your local AI.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <label className="text-sm font-medium">Endpoint URL</label>
              <div className="flex gap-2">
                <Input
                  value={endpoint}
                  onChange={(e) => setEndpoint(e.target.value)}
                  placeholder="http://localhost:1234/v1"
                  data-testid="input-endpoint"
                />
                <Button
                  variant="outline"
                  onClick={testConnection}
                  disabled={connectionStatus === "checking" || !endpoint.trim()}
                  data-testid="button-test-connection"
                >
                  {connectionStatus === "checking" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "Test"
                  )}
                </Button>
              </div>

              <div className="min-h-[24px]" data-testid="text-connection-status">
                {connectionStatus === "checking" && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Checking connection...
                  </div>
                )}
                {connectionStatus === "connected" && (
                  <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    Connected {models.length > 0 && `- ${models.length} model${models.length !== 1 ? "s" : ""} available`}
                  </div>
                )}
                {connectionStatus === "failed" && (
                  <div className="flex items-center gap-2 text-sm text-destructive">
                    <XCircle className="w-4 h-4" />
                    Connection failed. Make sure LM Studio is running.
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                className="text-sm text-muted-foreground underline-offset-4 hover:underline"
                onClick={() => setCurrentStep(3)}
                data-testid="button-skip"
              >
                Skip for now
              </button>
              <Button
                onClick={() => setCurrentStep(2)}
                disabled={connectionStatus !== "connected"}
                data-testid="button-next-step-1"
              >
                Next
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {currentStep === 2 && (
          <div className="space-y-6">
            <DialogHeader>
              <DialogTitle>Choose Your Model</DialogTitle>
              <DialogDescription>
                Select the AI model you'd like to use for code generation.
              </DialogDescription>
            </DialogHeader>

            {models.length > 0 ? (
              <div className="space-y-2 max-h-[300px] overflow-y-auto" data-testid="list-models">
                {models.map((model, index) => (
                  <button
                    key={model.id}
                    className={`w-full flex items-center justify-between gap-2 p-3 rounded-md border text-left transition-colors ${
                      selectedModel === model.id
                        ? "border-primary bg-primary/5"
                        : "border-border hover-elevate"
                    }`}
                    onClick={() => setSelectedModel(model.id)}
                    data-testid={`button-model-${index}`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{model.id}</p>
                      <p className="text-xs text-muted-foreground">
                        {model.size === "small" && "Small model"}
                        {model.size === "medium" && "Medium model"}
                        {model.size === "large" && "Large model"}
                        {model.size === "unknown" && "Model"}
                        {model.isCoder && " · Optimized for code"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {index === recommendedIndex && (
                        <Badge variant="secondary" className="text-xs" data-testid="text-recommended">
                          Recommended
                        </Badge>
                      )}
                      {selectedModel === model.id && (
                        <CheckCircle2 className="w-4 h-4 text-primary" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-sm text-muted-foreground">No models detected. You can configure this later in Settings.</p>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <Button variant="ghost" onClick={() => setCurrentStep(1)} data-testid="button-back-step-2">
                Back
              </Button>
              <Button
                onClick={() => setCurrentStep(3)}
                disabled={models.length > 0 && !selectedModel}
                data-testid="button-next-step-2"
              >
                Next
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {currentStep === 3 && (
          <div className="space-y-6">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Sparkles className="w-5 h-5" />
                You're All Set!
              </DialogTitle>
              <DialogDescription>
                Your LocalForge configuration is ready.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 rounded-md border p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">Endpoint</span>
                <span className="text-sm font-medium truncate max-w-[250px]">{endpoint}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">Model</span>
                <span className="text-sm font-medium truncate max-w-[250px]">
                  {selectedModel || "Not selected"}
                </span>
              </div>
            </div>

            <Button
              className="w-full"
              onClick={handleStartBuilding}
              data-testid="button-start-building"
            >
              <Sparkles className="w-4 h-4" />
              Start Building
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}