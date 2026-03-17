import { Zap, Hammer, Layers } from "lucide-react";

interface BuildModeProgressProps {
  buildMode: string | null;
  isGenerating: boolean;
}

export function BuildModeProgressBadge({ buildMode, isGenerating }: BuildModeProgressProps) {
  if (!isGenerating || !buildMode) return null;

  const effectiveMode = buildMode || localStorage.getItem("localforge-build-mode") || "build";

  if (effectiveMode === "deep-build") return null;

  const config = effectiveMode === "quick-fix"
    ? {
        icon: Zap,
        label: "Quick Fix",
        className: "text-amber-500 bg-amber-500/10 border-amber-500/20",
      }
    : {
        icon: Hammer,
        label: "Build",
        className: "text-blue-500 bg-blue-500/10 border-blue-500/20",
      };

  const Icon = config.icon;

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs font-medium transition-all duration-200 ${config.className}`}
      data-testid={`build-mode-badge-${effectiveMode}`}
    >
      <Icon className="h-3 w-3" />
      <span>{config.label}</span>
    </div>
  );
}
