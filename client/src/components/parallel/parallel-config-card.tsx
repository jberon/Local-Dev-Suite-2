import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Zap, Eye, Gauge } from "lucide-react";
import type { ParallelConfig } from "./types";

interface ParallelConfigCardProps {
  config: ParallelConfig;
  onChange: (config: ParallelConfig) => void;
  onSave: () => void;
  isSaving: boolean;
}

export function ParallelConfigCard({ config, onChange, onSave, isSaving }: ParallelConfigCardProps) {
  return (
    <Card>
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Zap className="h-4 w-4" />
          Parallel Execution
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-0 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="parallel-enabled" className="text-xs">Enable Parallel Execution</Label>
          <Switch
            id="parallel-enabled"
            checked={config.enabled}
            onCheckedChange={(v) => onChange({ ...config, enabled: v })}
            data-testid="switch-parallel-enabled"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs">Max Concurrent Tasks</Label>
          <Select
            value={String(config.maxConcurrentChunks)}
            onValueChange={(v) => onChange({ ...config, maxConcurrentChunks: parseInt(v) })}
          >
            <SelectTrigger className="w-16 h-7 text-xs" data-testid="select-max-concurrent">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">1</SelectItem>
              <SelectItem value="2">2</SelectItem>
              <SelectItem value="3">3</SelectItem>
              <SelectItem value="4">4</SelectItem>
              <SelectItem value="5">5</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="lookahead-enabled" className="text-xs flex items-center gap-1">
            <Eye className="h-3 w-3" />
            Lookahead Planning
          </Label>
          <Switch
            id="lookahead-enabled"
            checked={config.enableLookahead}
            onCheckedChange={(v) => onChange({ ...config, enableLookahead: v })}
            data-testid="switch-lookahead"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="quality-enabled" className="text-xs flex items-center gap-1">
            <Gauge className="h-3 w-3" />
            Concurrent Quality Check
          </Label>
          <Switch
            id="quality-enabled"
            checked={config.enableConcurrentQuality}
            onCheckedChange={(v) => onChange({ ...config, enableConcurrentQuality: v })}
            data-testid="switch-concurrent-quality"
          />
        </div>

        <Button
          size="sm"
          onClick={onSave}
          disabled={isSaving}
          className="w-full"
          data-testid="button-save-parallel-config"
        >
          {isSaving ? "Saving..." : "Save Configuration"}
        </Button>
      </CardContent>
    </Card>
  );
}
