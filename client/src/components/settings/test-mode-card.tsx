import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Loader2, Check, AlertCircle, Zap, FlaskConical } from "lucide-react";

interface TestModeStatus {
  available: boolean;
  active: boolean;
  connected: boolean;
  error?: string;
  model?: string;
}

interface TestModeCardProps {
  status: TestModeStatus;
  loading: boolean;
  onToggle: (enable: boolean) => void;
}

export function TestModeCard({ status, loading, onToggle }: TestModeCardProps) {
  if (!status.available) return null;

  return (
    <Card className="border-primary/50 bg-primary/5">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-primary" />
            <CardTitle className="text-base">Test Mode</CardTitle>
            {status.active && (
              <Badge variant="default" className="ml-1">
                <Zap className="w-3 h-3 mr-1" />
                Active
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <Switch
              checked={status.active}
              onCheckedChange={onToggle}
              disabled={loading}
              data-testid="switch-test-mode"
            />
          </div>
        </div>
        <CardDescription>
          Use Replit AI (OpenAI) for testing without local LM Studio.
          {status.active && status.model && (
            <span className="text-primary"> Using {status.model}</span>
          )}
        </CardDescription>
        {status.active && !status.connected && status.error && (
          <div className="flex items-center gap-2 mt-2 text-sm text-destructive">
            <AlertCircle className="w-4 h-4" />
            {status.error}
          </div>
        )}
        {status.active && status.connected && (
          <div className="flex items-center gap-2 mt-2 text-sm text-green-600">
            <Check className="w-4 h-4" />
            Connected and ready
          </div>
        )}
      </CardHeader>
    </Card>
  );
}

export type { TestModeStatus };
