import { useLocation } from "wouter";
import {
  ArrowRight,
  Box,
  Paintbrush,
  Paperclip,
  Zap,
  Sparkles,
  ChevronDown,
  Globe,
  Settings,
  Palette,
  Blocks,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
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
      <Tabs value={mode} onValueChange={(v) => setMode(v as "app" | "design")} className="w-full">
        <TabsList className="grid w-full grid-cols-2 h-11 p-1 bg-muted/50 rounded-xl">
          <TabsTrigger 
            value="app" 
            className="flex items-center gap-2 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm transition-all text-sm"
            data-testid="tab-app-mode"
          >
            <Box className="h-4 w-4" />
            <span className="font-medium">App</span>
          </TabsTrigger>
          <TabsTrigger 
            value="design" 
            className="flex items-center gap-2 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm transition-all text-sm"
            data-testid="tab-design-mode"
          >
            <Paintbrush className="h-4 w-4" />
            <span className="font-medium">Design</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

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
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="sm"
                  className="gap-1.5 text-xs text-muted-foreground"
                  data-testid="dropdown-build-mode"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Build</span>
                  <ChevronDown className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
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
              </DropdownMenuContent>
            </DropdownMenu>

            <Button 
              variant="ghost" 
              size="icon"
              data-testid="button-attach"
            >
              <Paperclip className="h-4 w-4" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={onOpenDesignPicker}
              className={selectedDesignPresetId ? "text-primary" : ""}
              data-testid="button-design-picker"
            >
              <Palette className="h-4 w-4" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={onOpenComponentLibrary}
              className={selectedComponentIds.length > 0 ? "text-primary" : ""}
              data-testid="button-component-library"
            >
              <Blocks className="h-4 w-4" />
            </Button>
            {selectedComponentIds.length > 0 && (
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                {selectedComponentIds.length}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            <Button
              variant="ghost"
              size="icon"
              onClick={onOpenImportUrl}
              data-testid="button-import-url"
            >
              <Globe className="h-4 w-4" />
            </Button>

            <Button 
              variant="ghost" 
              size="icon"
              data-testid="button-quick-actions"
            >
              <Zap className="h-4 w-4" />
            </Button>

            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => navigate("/settings")}
              data-testid="button-prompt-settings"
            >
              <Settings className="h-4 w-4" />
            </Button>

            <Button
              onClick={onSubmit}
              disabled={!prompt.trim() || isGenerating || !isConnected}
              variant="default"
              size="sm"
              className="gap-1.5 ml-1"
              data-testid="button-start-generation"
            >
              <span className="font-medium">Generate</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center gap-3 text-xs text-muted-foreground flex-wrap">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button 
              variant="ghost" 
              size="sm" 
              className="gap-1 text-xs text-muted-foreground"
              data-testid="dropdown-app-type"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Web app</span>
              <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem data-testid="menu-item-app-web">Web app</DropdownMenuItem>
            <DropdownMenuItem data-testid="menu-item-app-mobile">Mobile app</DropdownMenuItem>
            <DropdownMenuItem data-testid="menu-item-app-desktop">Desktop app</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button 
              variant="ghost" 
              size="sm" 
              className="gap-1 text-xs text-muted-foreground"
              data-testid="dropdown-autonomy"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Auto</span>
              <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem data-testid="menu-item-autonomy-low">Low</DropdownMenuItem>
            <DropdownMenuItem data-testid="menu-item-autonomy-medium">Medium</DropdownMenuItem>
            <DropdownMenuItem data-testid="menu-item-autonomy-high">High</DropdownMenuItem>
            <DropdownMenuItem data-testid="menu-item-autonomy-max">Max</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
