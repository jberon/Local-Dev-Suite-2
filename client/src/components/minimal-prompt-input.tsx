import { useState, useRef, useEffect } from "react";
import { 
  Paperclip, 
  ArrowRight,
  Settings,
  SlidersHorizontal,
  Zap,
  Sparkles,
  Globe,
  ChevronDown,
  Box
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

interface MinimalPromptInputProps {
  onGenerate: (prompt: string, mode: "app" | "design") => void;
  isGenerating: boolean;
  isConnected: boolean;
  onAttach?: () => void;
  attachments?: Attachment[];
  onOpenSettings?: () => void;
  userName?: string;
  buildMode?: "fast" | "full";
  onBuildModeChange?: (mode: "fast" | "full") => void;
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
  buildMode = "fast",
  onBuildModeChange,
  autonomyLevel = "medium",
  onAutonomyChange,
}: MinimalPromptInputProps) {
  const [prompt, setPrompt] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [prompt]);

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
                  <DropdownMenuLabel className="text-xs text-muted-foreground">Build Speed</DropdownMenuLabel>
                  <DropdownMenuItem 
                    onClick={() => onBuildModeChange?.("fast")}
                    className="gap-2"
                    data-testid="menu-item-build-fast"
                  >
                    <Zap className="h-4 w-4" />
                    <div className="flex-1">
                      <div className="font-medium">Fast</div>
                      <div className="text-xs text-muted-foreground">Quick edits (10-60s)</div>
                    </div>
                    {buildMode === "fast" && <div className="w-1.5 h-1.5 rounded-full bg-primary" />}
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    onClick={() => onBuildModeChange?.("full")}
                    className="gap-2"
                    data-testid="menu-item-build-full"
                  >
                    <Sparkles className="h-4 w-4" />
                    <div className="flex-1">
                      <div className="font-medium">Full Build</div>
                      <div className="text-xs text-muted-foreground">Complete app (5-15min)</div>
                    </div>
                    {buildMode === "full" && <div className="w-1.5 h-1.5 rounded-full bg-primary" />}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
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
              <span className="font-medium">Build</span>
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
