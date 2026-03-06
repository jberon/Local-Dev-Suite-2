import { Badge } from "@/components/ui/badge";
import { Search, Target, Megaphone, TrendingUp, Wallet, ClipboardCheck } from "lucide-react";

const PHASES = [
  { id: "research", label: "Research", Icon: Search },
  { id: "strategy", label: "Strategy", Icon: Target },
  { id: "marketing", label: "Marketing", Icon: Megaphone },
  { id: "growth", label: "Growth", Icon: TrendingUp },
  { id: "finance", label: "Finance", Icon: Wallet },
  { id: "review", label: "Review", Icon: ClipboardCheck },
];

interface PhaseIndicatorProps {
  currentPhase: string | null;
  iteration: number;
}

export function PhaseIndicator({ currentPhase, iteration }: PhaseIndicatorProps) {
  const currentIndex = currentPhase ? PHASES.findIndex(p => p.id === currentPhase) : -1;

  return (
    <div className="flex items-center gap-1" data-testid="phase-indicator">
      {iteration > 0 && (
        <span className="text-xs text-muted-foreground mr-2">Cycle {iteration}</span>
      )}
      {PHASES.map((phase, i) => {
        const isActive = i === currentIndex;
        const isComplete = currentIndex > -1 && i < currentIndex;

        return (
          <div key={phase.id} className="flex items-center">
            <div
              className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs transition-all ${
                isActive
                  ? "bg-primary/15 text-primary font-medium ring-1 ring-primary/30"
                  : isComplete
                  ? "bg-muted text-muted-foreground"
                  : "text-muted-foreground/50"
              }`}
              data-testid={`phase-${phase.id}`}
            >
              <phase.Icon className="h-3 w-3" />
              <span className="hidden sm:inline">{phase.label}</span>
            </div>
            {i < PHASES.length - 1 && (
              <div
                className={`w-3 h-px mx-0.5 ${
                  isComplete ? "bg-primary/40" : "bg-muted-foreground/20"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
