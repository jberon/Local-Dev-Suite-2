import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Brain, Hammer, Info } from "lucide-react";
import type { DualModelSettings as DualModelSettingsType } from "@shared/schema";

interface ModelsTabProps {
  dualModel: DualModelSettingsType;
  setDualModel: (updater: (d: DualModelSettingsType) => DualModelSettingsType) => void;
  saveModelSettings: () => void;
}

export function ModelsTab({ dualModel, setDualModel, saveModelSettings }: ModelsTabProps) {
  return (
    <div className="space-y-4" data-testid="section-models">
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
