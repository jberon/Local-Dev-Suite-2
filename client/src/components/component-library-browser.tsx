import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Blocks, Check, Code, Plus } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { ComponentEntry } from "@shared/schema";

const CATEGORY_LABELS: Record<string, string> = {
  all: "All",
  navigation: "Navigation",
  hero: "Hero",
  form: "Forms",
  card: "Cards",
  footer: "Footer",
  sidebar: "Sidebar",
  table: "Tables",
  modal: "Modals",
  list: "Lists",
  layout: "Layout",
};

const DIFFICULTY_COLORS: Record<string, string> = {
  beginner: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  intermediate: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  advanced: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20",
};

interface ComponentLibraryBrowserProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedComponents: string[];
  onToggleComponent: (id: string, promptFragment: string) => void;
}

export function ComponentLibraryBrowser({
  open,
  onOpenChange,
  selectedComponents,
  onToggleComponent,
}: ComponentLibraryBrowserProps) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: components = [], isLoading } = useQuery<ComponentEntry[]>({
    queryKey: ["/api/components"],
    enabled: open,
  });

  const useMut = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/components/${id}/use`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/components"] });
    },
  });

  const filtered = activeCategory === "all"
    ? components
    : components.filter(c => c.category === activeCategory);

  const categories = ["all", ...Array.from(new Set(components.map(c => c.category)))];

  const handleToggle = (comp: ComponentEntry) => {
    if (!selectedComponents.includes(comp.id)) {
      useMut.mutate(comp.id);
    }
    onToggleComponent(comp.id, comp.promptFragment);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto" data-testid="dialog-component-library">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2" data-testid="text-component-library-title">
            <Blocks className="h-5 w-5 text-primary" />
            Component Library
          </DialogTitle>
          <DialogDescription data-testid="text-component-library-desc">
            Select components to include in your project. Their descriptions will be added to the generation prompt.
          </DialogDescription>
        </DialogHeader>

        {selectedComponents.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap" data-testid="selected-components-count">
            <Badge variant="secondary" className="text-xs">
              {selectedComponents.length} selected
            </Badge>
          </div>
        )}

        <Tabs value={activeCategory} onValueChange={setActiveCategory} className="mb-2">
          <TabsList className="h-auto p-1 bg-muted/50 rounded-lg flex-wrap gap-1">
            {categories.map(cat => (
              <TabsTrigger
                key={cat}
                value={cat}
                className="text-xs rounded-md px-2.5 py-1.5 data-[state=active]:bg-background data-[state=active]:shadow-sm"
                data-testid={`tab-component-category-${cat}`}
              >
                {CATEGORY_LABELS[cat] || cat}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[1, 2, 3, 4].map(i => (
              <Skeleton key={i} className="h-32 rounded-md" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filtered.map(comp => {
              const isSelected = selectedComponents.includes(comp.id);
              const isExpanded = expandedId === comp.id;
              return (
                <Card
                  key={comp.id}
                  className={`overflow-visible cursor-pointer hover-elevate transition-all ${isSelected ? "ring-2 ring-primary" : ""}`}
                  data-testid={`card-component-${comp.id}`}
                >
                  <div className="p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-medium text-foreground" data-testid={`text-component-name-${comp.id}`}>
                        {comp.name}
                      </h3>
                      <Button
                        size="icon"
                        variant={isSelected ? "default" : "outline"}
                        onClick={(e) => { e.stopPropagation(); handleToggle(comp); }}
                        data-testid={`button-toggle-component-${comp.id}`}
                      >
                        {isSelected ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      </Button>
                    </div>

                    <p className="text-xs text-muted-foreground line-clamp-2" data-testid={`text-component-desc-${comp.id}`}>
                      {comp.description}
                    </p>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge
                        variant="secondary"
                        className={`text-[10px] px-1.5 py-0 border ${DIFFICULTY_COLORS[comp.difficulty]}`}
                        data-testid={`badge-component-difficulty-${comp.id}`}
                      >
                        {comp.difficulty}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0" data-testid={`badge-component-category-${comp.id}`}>
                        {comp.category}
                      </Badge>
                      {comp.usageCount > 0 && (
                        <span className="text-[10px] text-muted-foreground">
                          {comp.usageCount} uses
                        </span>
                      )}
                    </div>

                    {comp.codeSnippet && (
                      <div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-xs gap-1 text-muted-foreground p-0 h-auto"
                          onClick={(e) => { e.stopPropagation(); setExpandedId(isExpanded ? null : comp.id); }}
                          data-testid={`button-show-code-${comp.id}`}
                        >
                          <Code className="h-3 w-3" />
                          {isExpanded ? "Hide code" : "Show code"}
                        </Button>
                        {isExpanded && (
                          <pre className="mt-1.5 p-2 bg-muted rounded-md text-[10px] overflow-x-auto max-h-32" data-testid={`code-snippet-${comp.id}`}>
                            <code>{comp.codeSnippet}</code>
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        <div className="flex justify-end gap-2 mt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-component-cancel">
            Cancel
          </Button>
          <Button onClick={() => onOpenChange(false)} data-testid="button-component-done">
            Done ({selectedComponents.length} selected)
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
