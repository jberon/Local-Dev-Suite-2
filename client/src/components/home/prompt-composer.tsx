import { useLocation } from "wouter";
import {
  ArrowRight,
  Paperclip,
  Zap,
  Sparkles,
  Globe,
  Settings,
  Palette,
  Blocks,
  SlidersHorizontal,
  Box,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";

interface PromptComposerProps {
  prompt: string;
  setPrompt: (prompt: string) => void;
  mode: "app" | "design";
  setMode: (mode: "app" | "design") => void;
  onSubmit: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  isGenerating: boolean;
  isConnected: boolean;
  selectedDesignPresetId: string | undefined;
  onOpenDesignPicker: () => void;
  selectedComponentIds: string[];
  onOpenComponentLibrary: () => void;
  onOpenImportUrl: () => void;
}

export function PromptComposer({
  prompt,
  setPrompt,
  mode,
  setMode,
  onSubmit,
  onKeyDown,
  isGenerating,
  isConnected,
  selectedDesignPresetId,
  onOpenDesignPicker,
  selectedComponentIds,
  onOpenComponentLibrary,
  onOpenImportUrl,
}: PromptComposerProps) {
  const [, navigate] = useLocation();

  return (
    <div className="w-full max-w-[600px] space-y-3">
      <div className="relative bg-background border rounded-2xl shadow-sm focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary/50 transition-all">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Describe your idea..."
          className="w-full min-h-[120px] max-h-[200px] p-4 pb-14 bg-transparent border-0 resize-none focus:outline-none text-sm placeholder:text-muted-foreground/60"
          disabled={isGenerating || !isConnected}
          data-testid="textarea-home-prompt"
        />

        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 flex-wrap">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon"
                  data-testid="button-attach"
                >
                  <Paperclip className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Attach files</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onOpenDesignPicker}
                  className={selectedDesignPresetId ? "text-primary" : ""}
                  data-testid="button-design-picker"
                >
                  <Palette className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Design system</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onOpenComponentLibrary}
                  className={selectedComponentIds.length > 0 ? "text-primary" : ""}
                  data-testid="button-component-library"
                >
                  <Blocks className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Components</TooltipContent>
            </Tooltip>
            {selectedComponentIds.length > 0 && (
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                {selectedComponentIds.length}
              </Badge>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon"
                  data-testid="dropdown-options"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48">
                <DropdownMenuLabel className="text-xs text-muted-foreground">Build Speed</DropdownMenuLabel>
                <DropdownMenuItem className="gap-2" data-testid="menu-item-build-fast">
                  <Zap className="h-4 w-4" />
                  <div>
                    <div className="font-medium text-sm">Fast</div>
                    <div className="text-xs text-muted-foreground">Quick edits (10-60s)</div>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuItem className="gap-2" data-testid="menu-item-build-full">
                  <Sparkles className="h-4 w-4" />
                  <div>
                    <div className="font-medium text-sm">Full Build</div>
                    <div className="text-xs text-muted-foreground">Complete app (5-15min)</div>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs text-muted-foreground">App Type</DropdownMenuLabel>
                <DropdownMenuItem data-testid="menu-item-app-web" className="gap-2">
                  <Globe className="h-3.5 w-3.5" />
                  <span>Web app</span>
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="menu-item-app-mobile" className="gap-2">
                  <Box className="h-3.5 w-3.5" />
                  <span>Mobile app</span>
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="menu-item-app-desktop" className="gap-2">
                  <Box className="h-3.5 w-3.5" />
                  <span>Desktop app</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={onOpenImportUrl}
                  className="gap-2"
                  data-testid="button-import-url"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Import from URL</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon"
                  onClick={() => navigate("/settings")}
                  data-testid="button-prompt-settings"
                >
                  <Settings className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Settings</TooltipContent>
            </Tooltip>

            <Button
              onClick={onSubmit}
              disabled={!prompt.trim() || isGenerating || !isConnected}
              variant="default"
              size="sm"
              className="gap-1.5 ml-1 rounded-xl"
              data-testid="button-start-generation"
            >
              <span className="font-medium">Build</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
