import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Brain, Hammer, Info, Search, Loader2, Sparkles, Check, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { DualModelSettings as DualModelSettingsType } from "@shared/schema";

interface ModelMatch {
  model: {
    id: string;
    name: string;
    role: string;
    parameterSize: string;
    memoryGB: number;
  };
  loadedId: string;
  score?: number;
}

interface RecommendResult {
  loadedModels: string[];
  matches: {
    plannerMatch: ModelMatch | null;
    builderMatch: ModelMatch | null;
    allMatches: ModelMatch[];
  };
  hardwareSummary: {
    totalMemoryGB: number;
    chip: string | null;
  };
}

interface ModelsTabProps {
  dualModel: DualModelSettingsType;
  setDualModel: (updater: (d: DualModelSettingsType) => DualModelSettingsType) => void;
  saveModelSettings: () => void;
}

export function ModelsTab({ dualModel, setDualModel, saveModelSettings }: ModelsTabProps) {
  const [detecting, setDetecting] = useState(false);
  const [detectResult, setDetectResult] = useState<RecommendResult | null>(null);
  const [detectError, setDetectError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);
  const { toast } = useToast();

  const detectModels = useCallback(async () => {
    setDetecting(true);
    setDetectResult(null);
    setDetectError(null);
    try {
      const endpoint = dualModel.planner.endpoint || "http://localhost:1234/v1";
      const res = await fetch(`/api/llm/models/recommend?endpoint=${encodeURIComponent(endpoint)}`);
      if (res.ok) {
        const data = await res.json();
        setDetectResult(data);
      } else if (res.status === 429) {
        setDetectError("Rate limited. Please wait a moment and try again.");
        toast({ title: "Rate Limited", description: "Too many requests. Please wait and retry.", variant: "destructive" });
      } else {
        setDetectError(`Detection failed (${res.status}). Check that LM Studio is running.`);
        toast({ title: "Detection Failed", description: "Could not reach LM Studio. Make sure it is running.", variant: "destructive" });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error";
      setDetectError(`Connection failed: ${msg}`);
      toast({ title: "Connection Error", description: "Could not connect to the server. Check your network.", variant: "destructive" });
    } finally {
      setDetecting(false);
    }
  }, [dualModel.planner.endpoint, toast]);

  const applyMatch = useCallback((role: "planner" | "builder", loadedId: string) => {
    setDualModel(d => ({
      ...d,
      [role]: { ...d[role], model: loadedId },
    }));
    setApplied(true);
    setTimeout(() => setApplied(false), 2000);
  }, [setDualModel]);

  return (
    <div className="space-y-4" data-testid="section-models">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CardTitle className="flex items-center gap-2 text-base">
              <Search className="w-4 h-4" />
              Auto-Detect Models
            </CardTitle>
            <Button
              variant="outline"
              onClick={detectModels}
              disabled={detecting}
              data-testid="button-detect-models"
            >
              {detecting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Search className="w-4 h-4 mr-2" />
              )}
              Detect from LM Studio
            </Button>
          </div>
          <CardDescription>
            Scan your LM Studio for loaded models and auto-match them to the best planner and builder roles.
          </CardDescription>
        </CardHeader>
        {detectError && !detectResult && (
          <CardContent>
            <div className="flex items-center gap-2 text-sm text-destructive" data-testid="text-detect-error">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{detectError}</span>
            </div>
          </CardContent>
        )}
        {detectResult && (
          <CardContent className="space-y-3">
            {detectResult.loadedModels.length === 0 ? (
              <p className="text-sm text-muted-foreground" data-testid="text-no-models-found">
                No models found. Make sure LM Studio is running with a model loaded.
              </p>
            ) : (
              <>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    {detectResult.loadedModels.length} model{detectResult.loadedModels.length !== 1 ? "s" : ""} loaded
                    {detectResult.hardwareSummary.chip && ` · ${detectResult.hardwareSummary.chip}`}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {detectResult.loadedModels.map(m => (
                      <Badge key={m} variant="outline" className="text-xs font-mono" data-testid={`badge-loaded-${m}`}>{m}</Badge>
                    ))}
                  </div>
                </div>

                {detectResult.matches.plannerMatch && (
                  <div className="flex items-center justify-between gap-2 p-2 rounded-md border bg-muted/30">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="secondary" className="text-xs">Planner</Badge>
                        <Sparkles className="w-3 h-3 text-purple-500" />
                        <span className="text-sm font-medium" data-testid="text-planner-match">{detectResult.matches.plannerMatch.model.name}</span>
                      </div>
                      <p className="text-xs text-muted-foreground font-mono">{detectResult.matches.plannerMatch.loadedId}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => applyMatch("planner", detectResult.matches.plannerMatch!.loadedId)}
                      data-testid="button-apply-planner-match"
                    >
                      {applied ? <Check className="w-3 h-3" /> : "Use"}
                    </Button>
                  </div>
                )}

                {detectResult.matches.builderMatch && (
                  <div className="flex items-center justify-between gap-2 p-2 rounded-md border bg-muted/30">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="secondary" className="text-xs">Builder</Badge>
                        <Sparkles className="w-3 h-3 text-orange-500" />
                        <span className="text-sm font-medium" data-testid="text-builder-match">{detectResult.matches.builderMatch.model.name}</span>
                      </div>
                      <p className="text-xs text-muted-foreground font-mono">{detectResult.matches.builderMatch.loadedId}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => applyMatch("builder", detectResult.matches.builderMatch!.loadedId)}
                      data-testid="button-apply-builder-match"
                    >
                      {applied ? <Check className="w-3 h-3" /> : "Use"}
                    </Button>
                  </div>
                )}

                {!detectResult.matches.plannerMatch && !detectResult.matches.builderMatch && (
                  <p className="text-sm text-muted-foreground" data-testid="text-no-matches">
                    No recognized models found. You can still use any loaded model by entering its name manually below.
                  </p>
                )}
              </>
            )}
          </CardContent>
        )}
      </Card>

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
    </div>
  );
}
