import { useState, useRef, useEffect } from "react";
import { 
  Paperclip, 
  ArrowRight,
  Settings,
  SlidersHorizontal,
  Zap,
  Sparkles,
  Layers,
  Globe,
  Box,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import type { Attachment } from "@/hooks/use-file-attachments";

type BuildMode = "quick-fix" | "build" | "deep-build";

const BUILD_MODES: Array<{
  value: BuildMode;
  label: string;
  shortLabel: string;
  description: string;
  estimatedTime: string;
  icon: typeof Zap;
}> = [
  {
    value: "quick-fix",
    label: "Quick Fix",
    shortLabel: "Quick",
    description: "Scoped changes, bug fixes, style tweaks",
    estimatedTime: "10-60s",
    icon: Zap,
  },
  {
    value: "build",
    label: "Build",
    shortLabel: "Build",
    description: "Full generation with smart routing and quality pipeline",
    estimatedTime: "1-10min",
    icon: Sparkles,
  },
  {
    value: "deep-build",
    label: "Deep Build",
    shortLabel: "Deep",
    description: "Multi-feature builds with decomposition and iterative refinement",
    estimatedTime: "10-30min",
    icon: Layers,
  },
];

interface MinimalPromptInputProps {
  onGenerate: (prompt: string, mode: "app" | "design") => void;
  isGenerating: boolean;
  isConnected: boolean;
  onAttach?: () => void;
  attachments?: Attachment[];
  onOpenSettings?: () => void;
  userName?: string;
  buildMode?: BuildMode;
  onBuildModeChange?: (mode: BuildMode) => void;
  autonomyLevel?: "low" | "medium" | "high" | "max";
  onAutonomyChange?: (level: "low" | "medium" | "high" | "max") => void;
}

export function MinimalPromptInput({
  onGenerate,
  isGenerating,
  isConnected,
  onAttach,
  attachments = [],
  onOpenSettings,
  userName,
  buildMode = "build",
  onBuildModeChange,
  autonomyLevel = "medium",
  onAutonomyChange,
}: MinimalPromptInputProps) {
  const [prompt, setPrompt] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [localBuildMode, setLocalBuildMode] = useState<BuildMode>(() => {
    const stored = localStorage.getItem("localforge-build-mode");
    if (stored === "fast") return "quick-fix";
    if (stored === "full") return "build";
    if (stored === "quick-fix" || stored === "build" || stored === "deep-build") return stored;
    return buildMode;
  });

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [prompt]);

  useEffect(() => {
    localStorage.setItem("localforge-build-mode", localBuildMode);
    onBuildModeChange?.(localBuildMode);
  }, [localBuildMode, onBuildModeChange]);

  const handleSubmit = () => {
    if (prompt.trim() && !isGenerating && isConnected) {
      onGenerate(prompt.trim(), "app");
      setPrompt("");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const greeting = userName ? `Hi ${userName},` : "Hi there,";
  const activeModeConfig = BUILD_MODES.find(m => m.value === localBuildMode)!;
  const ActiveIcon = activeModeConfig.icon;

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 py-8 animate-in fade-in duration-500">
      <div className="text-center mb-8 space-y-2">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
          {greeting}
        </h1>
        <p className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
          what do you want to make?
        </p>
      </div>

      <div className="w-full max-w-2xl space-y-3">
        <div className="flex items-center justify-center gap-1 p-1 bg-muted/50 rounded-xl w-fit mx-auto" data-testid="build-mode-selector">
          {BUILD_MODES.map((m) => {
            const Icon = m.icon;
            const isActive = localBuildMode === m.value;
            return (
              <Tooltip key={m.value}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => setLocalBuildMode(m.value)}
                    disabled={isGenerating}
                    aria-pressed={isActive}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                      isActive
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground hover:bg-background/50"
                    }`}
                    data-testid={`build-mode-${m.value}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.shortLabel}</span>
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

        <div className="relative bg-background border rounded-2xl shadow-sm focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary/50 transition-all">
          <textarea
            ref={textareaRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe the idea you want to build..."
            className="w-full min-h-[120px] max-h-[200px] p-4 pb-16 bg-transparent border-0 resize-none focus:outline-none text-base placeholder:text-muted-foreground/60"
            disabled={isGenerating || !isConnected}
            data-testid="textarea-minimal-prompt"
          />

          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="text-muted-foreground"
                    onClick={onAttach}
                    data-testid="button-attach"
                  >
                    <Paperclip className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Attach files</TooltipContent>
              </Tooltip>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    className="text-muted-foreground"
                    data-testid="dropdown-options"
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56">
                  <DropdownMenuLabel className="text-xs text-muted-foreground">App Type</DropdownMenuLabel>
                  <DropdownMenuItem data-testid="menu-item-app-web" className="gap-2">
                    <Globe className="h-4 w-4" />
                    <span>Web app</span>
                    <div className="ml-auto w-1.5 h-1.5 rounded-full bg-primary" />
                  </DropdownMenuItem>
                  <DropdownMenuItem data-testid="menu-item-app-mobile" className="gap-2">
                    <Box className="h-4 w-4" />
                    <span>Mobile app</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs text-muted-foreground">Autonomy</DropdownMenuLabel>
                  {(["low", "medium", "high", "max"] as const).map((level) => (
                    <DropdownMenuItem 
                      key={level}
                      onClick={() => onAutonomyChange?.(level)}
                      className="gap-2"
                      data-testid={`menu-item-autonomy-${level}`}
                    >
                      <div className="flex-1">
                        <span className="capitalize">{level}</span>
                      </div>
                      {autonomyLevel === level && <div className="w-1.5 h-1.5 rounded-full bg-primary" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    className="text-muted-foreground"
                    onClick={onOpenSettings}
                    data-testid="button-prompt-settings"
                  >
                    <Settings className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Settings</TooltipContent>
              </Tooltip>
            </div>

            <Button
              onClick={handleSubmit}
              disabled={!prompt.trim() || isGenerating || !isConnected}
              variant="default"
              className="gap-2 rounded-xl"
              data-testid="button-start-generation"
            >
              <ActiveIcon className="h-3.5 w-3.5" />
              <span className="font-medium">{activeModeConfig.shortLabel}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-1">
            {attachments.map((attachment, idx) => (
              <div 
                key={idx}
                className="flex items-center gap-2 px-3 py-1.5 bg-muted/50 rounded-lg text-sm"
              >
                <Paperclip className="h-3 w-3" />
                <span className="truncate max-w-[150px]">{attachment.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
