import { useState, useEffect } from "react";
import { Zap, Sparkles, Layers, Clock } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type BuildMode = "quick-fix" | "build" | "deep-build";

const MODES: Array<{
  value: BuildMode;
  label: string;
  description: string;
  estimatedTime: string;
  icon: typeof Zap;
}> = [
  {
    value: "quick-fix",
    label: "Quick",
    description: "Scoped changes, bug fixes, style tweaks",
    estimatedTime: "10-60s",
    icon: Zap,
  },
  {
    value: "build",
    label: "Build",
    description: "Full generation with smart routing and quality pipeline",
    estimatedTime: "1-10min",
    icon: Sparkles,
  },
  {
    value: "deep-build",
    label: "Deep",
    description: "Multi-feature builds with decomposition and iterative refinement",
    estimatedTime: "10-30min",
    icon: Layers,
  },
];

interface BuildSpeedToggleProps {
  projectId?: string;
  onModeChange?: (mode: BuildMode) => void;
}

export function BuildSpeedToggle({ projectId, onModeChange }: BuildSpeedToggleProps) {
  const [activeMode, setActiveMode] = useState<BuildMode>(() => {
    const stored = localStorage.getItem("localforge-build-mode");
    if (stored === "fast") return "quick-fix";
    if (stored === "full") return "build";
    if (stored === "quick-fix" || stored === "build" || stored === "deep-build") return stored;
    return "build";
  });

  useEffect(() => {
    localStorage.setItem("localforge-build-mode", activeMode);
    onModeChange?.(activeMode);
  }, [activeMode, onModeChange]);

  return (
    <div className="flex items-center gap-1 p-1 bg-muted/50 rounded-lg" data-testid="build-speed-toggle">
      {MODES.map((m) => {
        const Icon = m.icon;
        const isActive = activeMode === m.value;
        return (
          <Tooltip key={m.value}>
            <TooltipTrigger asChild>
              <button
                onClick={() => setActiveMode(m.value)}
                aria-pressed={isActive}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-background/50"
                }`}
                data-testid={`build-mode-${m.value}`}
              >
                <Icon className="h-3 w-3" />
                <span>{m.label}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-[200px]">
              <p className="font-medium text-sm">{m.label}</p>
              <p className="text-xs text-muted-foreground">{m.description}</p>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {m.estimatedTime}
              </p>
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
