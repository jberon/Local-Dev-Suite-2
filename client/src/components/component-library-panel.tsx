'use client';

import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Library,
  Search,
  Copy,
  Check,
  Code,
  FileCode,
  ChevronDown,
  ChevronRight,
  Component,
  FunctionSquare,
  Wrench,
  Layers,
  Star,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ComponentLibraryPanelProps {
  projects: Array<{
    id: string;
    name: string;
    generatedFiles?: Array<{ path: string; content: string }>;
    generatedCode?: string;
  }>;
  onUseInPrompt: (componentRef: string) => void;
  currentProjectDescription?: string;
  currentProjectId?: string;
}

interface ExtractedComponent {
  name: string;
  projectId: string;
  projectName: string;
  filePath: string;
  code: string;
  lineCount: number;
  type: "page" | "component" | "hook" | "util";
}

interface MemoryComponent {
  id: string;
  name: string;
  filePath: string;
  sourceProjectId: string;
  sourceProjectName: string;
  code: string;
  category: string;
  tags: string[];
  successScore: number;
  starred: boolean;
  relevanceScore?: number;
  reason?: string;
}

type ComponentType = "all" | "page" | "component" | "hook" | "util";

const TYPE_LABELS: Record<string, string> = {
  all: "All",
  page: "Pages",
  component: "Components",
  hook: "Hooks",
  util: "Utils",
};

const TYPE_ICONS: Record<string, typeof Component> = {
  page: FileCode,
  component: Component,
  hook: FunctionSquare,
  util: Wrench,
};

function extractComponentType(filePath: string, componentName: string): "page" | "component" | "hook" | "util" {
  const lowerPath = filePath.toLowerCase();
  const lowerName = componentName.toLowerCase();

  if (lowerPath.includes("/pages/") || lowerPath.endsWith(".page.tsx")) {
    return "page";
  }
  if (lowerName.startsWith("use") || lowerPath.includes("/hooks/")) {
    return "hook";
  }
  if (lowerPath.includes("/utils/") || lowerPath.includes("/lib/")) {
    return "util";
  }
  return "component";
}

function extractComponentName(code: string, filePath: string): string | null {
  const patterns = [
    /export\s+default\s+function\s+(\w+)/,
    /export\s+function\s+(\w+)/,
    /function\s+(\w+)\s*\(/,
    /const\s+(\w+)\s*=\s*(?:async\s*)?\(/,
    /const\s+(\w+)\s*=\s*\{/,
  ];

  for (const pattern of patterns) {
    const match = code.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }

  const fileName = filePath.split("/").pop()?.replace(/\.(tsx?|jsx?)$/, "");
  return fileName || null;
}

function extractComponents(projects: ComponentLibraryPanelProps["projects"]): ExtractedComponent[] {
  const components: ExtractedComponent[] = [];

  for (const project of projects) {
    const files = project.generatedFiles || [];

    for (const file of files) {
      if (!/\.(tsx?|jsx?)$/.test(file.path)) continue;

      const code = file.content;
      const lines = code.split("\n");

      const componentName = extractComponentName(code, file.path);
      if (!componentName) continue;

      if (file.path.includes(".test.") || file.path.includes(".config.") || file.path.includes("node_modules")) {
        continue;
      }

      const componentType = extractComponentType(file.path, componentName);

      components.push({
        name: componentName,
        projectId: project.id,
        projectName: project.name,
        filePath: file.path,
        code: code,
        lineCount: lines.length,
        type: componentType,
      });
    }
  }

  return components;
}

function CodeSnippet({ code, maxHeight = "max-h-48" }: { code: string; maxHeight?: string }) {
  const lines = code.split("\n");
  const truncated = lines.length > 30;
  const displayCode = truncated ? lines.slice(0, 30).join("\n") + "\n// ..." : code;

  return (
    <pre
      className={`bg-muted rounded-md p-3 font-mono text-xs overflow-y-auto ${maxHeight} border border-border`}
      data-testid="code-snippet"
    >
      <code>{displayCode}</code>
    </pre>
  );
}

function RecommendedCard({
  component,
  onUseInPrompt,
  onToggleStar,
  starLoading,
}: {
  component: MemoryComponent;
  onUseInPrompt: (ref: string) => void;
  onToggleStar: (id: string) => void;
  starLoading: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Card className="hover-elevate rounded-md transition-all border-primary/20" data-testid={`card-recommended-${component.name}`}>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="h-4 w-4 text-primary flex-shrink-0" />
              <h3 className="font-semibold text-sm truncate" data-testid={`text-rec-name-${component.name}`}>
                {component.name}
              </h3>
            </div>
            <p className="text-xs text-muted-foreground truncate">
              from {component.sourceProjectName}
            </p>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-7 p-0"
              onClick={() => onToggleStar(component.id)}
              disabled={starLoading}
              data-testid={`button-star-${component.name}`}
            >
              <Star className={`h-4 w-4 ${component.starred ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"}`} />
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-2 flex-wrap">
          {component.successScore > 0 && (
            <Badge variant="outline" className="text-xs gap-1">
              <TrendingUp className="h-3 w-3" />
              {(component.successScore * 100).toFixed(0)}%
            </Badge>
          )}
          {component.reason && (
            <span className="text-xs text-muted-foreground truncate">{component.reason}</span>
          )}
        </div>

        {expanded && (
          <div className="mb-3 border-t pt-3">
            <CodeSnippet code={component.code} maxHeight="max-h-48" />
          </div>
        )}

        <div className="flex gap-2 flex-wrap">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setExpanded(!expanded)}
            className="flex-shrink-0"
            data-testid={`button-view-rec-${component.name}`}
          >
            {expanded ? (
              <>
                <ChevronDown className="h-3.5 w-3.5 mr-1" />
                Hide
              </>
            ) : (
              <>
                <ChevronRight className="h-3.5 w-3.5 mr-1" />
                View
              </>
            )}
          </Button>
          <Button
            size="sm"
            onClick={() => onUseInPrompt(`Use ${component.name} pattern from ${component.sourceProjectName}: ${component.filePath}`)}
            className="flex-shrink-0"
            data-testid={`button-use-rec-${component.name}`}
          >
            <Code className="h-3.5 w-3.5 mr-1" />
            Use
          </Button>
        </div>
      </div>
    </Card>
  );
}

function ComponentCard({
  component,
  copied,
  onCopyToClipboard,
  onUseInPrompt,
  onExpandCode,
  expandedComponentId,
  memoryId,
  starred,
  successScore,
  onToggleStar,
  starLoading,
}: {
  component: ExtractedComponent;
  copied: string | null;
  onCopyToClipboard: (componentRef: string) => void;
  onUseInPrompt: (componentRef: string) => void;
  onExpandCode: (id: string) => void;
  expandedComponentId: string | null;
  memoryId?: string;
  starred?: boolean;
  successScore?: number;
  onToggleStar?: (id: string) => void;
  starLoading?: boolean;
}) {
  const isExpanded = expandedComponentId === component.name + component.filePath;
  const TypeIcon = TYPE_ICONS[component.type];

  return (
    <Card className="hover-elevate rounded-md transition-all" data-testid={`card-component-${component.name}`}>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <TypeIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <h3 className="font-semibold text-sm truncate" data-testid={`text-component-name-${component.name}`}>
                {component.name}
              </h3>
            </div>
            <p className="text-xs text-muted-foreground truncate" data-testid={`text-file-path-${component.name}`}>
              {component.filePath}
            </p>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {memoryId && onToggleStar && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 w-7 p-0"
                onClick={() => onToggleStar(memoryId)}
                disabled={starLoading}
                data-testid={`button-star-${component.name}`}
              >
                <Star className={`h-4 w-4 ${starred ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"}`} />
              </Button>
            )}
            <Badge variant="outline" className="text-xs whitespace-nowrap">
              {component.lineCount} lines
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <Badge variant="secondary" className="text-xs">
            {component.projectName}
          </Badge>
          <Badge variant="secondary" className="text-xs">
            {TYPE_LABELS[component.type]}
          </Badge>
          {successScore !== undefined && successScore > 0 && (
            <Badge variant="outline" className="text-xs gap-1">
              <TrendingUp className="h-3 w-3" />
              {(successScore * 100).toFixed(0)}%
            </Badge>
          )}
        </div>

        {isExpanded && (
          <div className="mb-3 border-t pt-3">
            <CodeSnippet code={component.code} maxHeight="max-h-48" />
          </div>
        )}

        <div className="flex gap-2 flex-wrap">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onExpandCode(isExpanded ? "" : component.name + component.filePath)}
            className="flex-shrink-0"
            data-testid={`button-view-code-${component.name}`}
          >
            {isExpanded ? (
              <>
                <ChevronDown className="h-3.5 w-3.5 mr-1" />
                Hide
              </>
            ) : (
              <>
                <ChevronRight className="h-3.5 w-3.5 mr-1" />
                View Code
              </>
            )}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onCopyToClipboard(`Import ${component.name} from "${component.filePath}"`)}
            className="flex-shrink-0"
            data-testid={`button-copy-ref-${component.name}`}
          >
            {copied === component.name + component.filePath ? (
              <>
                <Check className="h-3.5 w-3.5 mr-1" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 mr-1" />
                Copy Ref
              </>
            )}
          </Button>
          <Button
            size="sm"
            onClick={() => onUseInPrompt(`Use ${component.name} from ${component.filePath}`)}
            className="flex-shrink-0"
            data-testid={`button-use-prompt-${component.name}`}
          >
            <Code className="h-3.5 w-3.5 mr-1" />
            Use
          </Button>
        </div>
      </div>
    </Card>
  );
}

export function ComponentLibraryPanel({ projects, onUseInPrompt, currentProjectDescription, currentProjectId }: ComponentLibraryPanelProps) {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState<ComponentType>("all");
  const [expandedComponentId, setExpandedComponentId] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const components = useMemo(() => extractComponents(projects), [projects]);

  const { data: memoryComponents = [] } = useQuery<MemoryComponent[]>({
    queryKey: ["/api/component-memory"],
  });

  const recommendationPrompt = currentProjectDescription || "";
  const { data: recommendations = [] } = useQuery<MemoryComponent[]>({
    queryKey: ["/api/component-memory/recommendations", recommendationPrompt, currentProjectId],
    queryFn: async () => {
      if (!recommendationPrompt.trim()) return [];
      const params = new URLSearchParams({ prompt: recommendationPrompt, limit: "5" });
      if (currentProjectId) params.set("projectId", currentProjectId);
      const res = await fetch(`/api/component-memory/recommendations?${params.toString()}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: recommendationPrompt.trim().length > 0,
  });

  const starMutation = useMutation({
    mutationFn: async (componentId: string) => {
      await apiRequest("POST", `/api/component-memory/${componentId}/star`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/component-memory"] });
      queryClient.invalidateQueries({ queryKey: ["/api/component-memory/recommendations"] });
    },
  });

  const memoryMap = useMemo(() => {
    const map = new Map<string, MemoryComponent>();
    for (const mc of memoryComponents) {
      map.set(`${mc.name}:${mc.sourceProjectId}:${mc.filePath}`, mc);
    }
    return map;
  }, [memoryComponents]);

  const filteredComponents = useMemo(() => {
    return components.filter((component) => {
      const matchesSearch =
        component.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        component.filePath.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesType = selectedType === "all" || component.type === selectedType;

      return matchesSearch && matchesType;
    });
  }, [components, searchQuery, selectedType]);

  const handleCopyToClipboard = (componentRef: string) => {
    navigator.clipboard.writeText(componentRef);
    setCopied(componentRef);
    toast({
      title: "Copied",
      description: "Component reference copied to clipboard",
    });
    setTimeout(() => setCopied(null), 2000);
  };

  const handleUseInPrompt = (componentRef: string) => {
    onUseInPrompt(componentRef);
    toast({
      title: "Added to Prompt",
      description: "Component reference added to your prompt",
    });
  };

  const handleToggleStar = (id: string) => {
    starMutation.mutate(id, {
      onSuccess: () => {
        toast({
          title: "Updated",
          description: "Component star toggled",
        });
      },
    });
  };

  const isEmpty = components.length === 0 && recommendations.length === 0;
  const hasRecommendations = recommendations.length > 0;

  return (
    <div className="flex flex-col h-full bg-background rounded-md border" data-testid="panel-component-library">
      <div className="p-4 border-b space-y-3">
        <div className="flex items-center gap-2" data-testid="text-library-header">
          <Library className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Component Library</h2>
          <Badge variant="secondary" className="ml-auto">
            {filteredComponents.length} of {components.length}
          </Badge>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or path..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 rounded-md"
            data-testid="input-search-components"
          />
        </div>

        <div className="flex gap-2 flex-wrap">
          {(["all", "page", "component", "hook", "util"] as ComponentType[]).map((type) => (
            <Button
              key={type}
              size="sm"
              variant="outline"
              onClick={() => setSelectedType(type)}
              className={`toggle-elevate ${selectedType === type ? "toggle-elevated" : ""} rounded-md`}
              data-testid={`button-filter-${type}`}
            >
              {TYPE_LABELS[type]}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-hidden">
        {isEmpty ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-8">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Layers className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="font-medium mb-2">No Components Yet</h3>
            <p className="text-sm text-muted-foreground max-w-xs">
              Generate some projects to start building your component library
            </p>
          </div>
        ) : (
          <ScrollArea className="h-full">
            <div className="p-4 space-y-4">
              {hasRecommendations && (
                <div data-testid="section-recommended">
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-semibold">Recommended</h3>
                    <Badge variant="secondary" className="text-xs">{recommendations.length}</Badge>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {recommendations.map((rec) => (
                      <RecommendedCard
                        key={rec.id}
                        component={rec}
                        onUseInPrompt={handleUseInPrompt}
                        onToggleStar={handleToggleStar}
                        starLoading={starMutation.isPending}
                      />
                    ))}
                  </div>
                </div>
              )}

              {filteredComponents.length === 0 && !hasRecommendations ? (
                <div className="flex flex-col items-center justify-center text-center py-8">
                  <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                    <Search className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <h3 className="font-medium mb-1">No Components Found</h3>
                  <p className="text-sm text-muted-foreground max-w-xs">
                    Try adjusting your search or filter criteria
                  </p>
                </div>
              ) : filteredComponents.length > 0 ? (
                <div>
                  {hasRecommendations && (
                    <div className="flex items-center gap-2 mb-3">
                      <Library className="h-4 w-4 text-muted-foreground" />
                      <h3 className="text-sm font-semibold">All Components</h3>
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredComponents.map((component) => {
                      const memKey = `${component.name}:${component.projectId}:${component.filePath}`;
                      const mem = memoryMap.get(memKey);
                      return (
                        <ComponentCard
                          key={component.name + component.filePath}
                          component={component}
                          copied={copied}
                          onCopyToClipboard={handleCopyToClipboard}
                          onUseInPrompt={handleUseInPrompt}
                          onExpandCode={setExpandedComponentId}
                          expandedComponentId={expandedComponentId}
                          memoryId={mem?.id}
                          starred={mem?.starred}
                          successScore={mem?.successScore}
                          onToggleStar={handleToggleStar}
                          starLoading={starMutation.isPending}
                        />
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          </ScrollArea>
        )}
      </div>
    </div>
  );
}
