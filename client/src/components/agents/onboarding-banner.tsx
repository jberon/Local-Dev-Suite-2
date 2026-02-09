import { X, Lightbulb, Rocket, Bot, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const ONBOARDING_COMPLETED_KEY = "localforge-onboarding-completed";
const ONBOARDING_SKIPPED_KEY = "localforge-onboarding-skipped";

export function shouldShowOnboardingBanner(): boolean {
  try {
    const completed = localStorage.getItem(ONBOARDING_COMPLETED_KEY);
    if (completed === "true") return false;
    const skipped = localStorage.getItem(ONBOARDING_SKIPPED_KEY);
    if (skipped === "true") return true;
    return false;
  } catch {
    return false;
  }
}

interface OnboardingBannerProps {
  onDismiss: () => void;
  onCreateProject: () => void;
}

export function OnboardingBanner({ onDismiss, onCreateProject }: OnboardingBannerProps) {
  return (
    <Card className="p-4 mb-4 border-primary/20 bg-primary/5" data-testid="onboarding-banner">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <Lightbulb className="h-5 w-5 text-primary" />
            <h3 className="font-semibold text-foreground" data-testid="text-onboarding-title">Welcome to the Agent Control Center</h3>
          </div>
          <p className="text-sm text-muted-foreground mb-3" data-testid="text-onboarding-description">
            This is your mission control for AI-powered code generation. Here's how to get started:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div className="flex items-start gap-2">
              <Bot className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <span className="font-medium text-foreground">Agents tab</span>
                <p className="text-muted-foreground text-xs">Monitor active builds and manage the queue</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Rocket className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <span className="font-medium text-foreground">Batch Launch</span>
                <p className="text-muted-foreground text-xs">Build multiple projects simultaneously</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <BarChart3 className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <span className="font-medium text-foreground">Metrics</span>
                <p className="text-muted-foreground text-xs">Track success rates and performance</p>
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <Button size="sm" onClick={onCreateProject} data-testid="button-onboarding-create">
              Create your first project
            </Button>
            <Button variant="ghost" size="sm" onClick={onDismiss} data-testid="button-onboarding-dismiss">
              Got it, dismiss
            </Button>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={onDismiss} className="shrink-0" data-testid="button-onboarding-close">
          <X className="h-4 w-4" />
        </Button>
      </div>
    </Card>
  );
}
