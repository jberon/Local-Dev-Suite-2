import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Sparkles, Layout, Check } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface Template {
  id: string;
  name: string;
  description: string;
  category: string;
  complexity: "simple" | "moderate" | "complex";
}

interface TemplateSelectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectTemplates: (templateIds: string[], projectName: string) => void;
}

function getComplexityColor(complexity: string) {
  switch (complexity) {
    case "simple":
      return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20";
    case "moderate":
      return "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20";
    case "complex":
      return "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20";
    default:
      return "";
  }
}

export function TemplateSelector({ open, onOpenChange, onSelectTemplates }: TemplateSelectorProps) {
  const [projectName, setProjectName] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [suggestInput, setSuggestInput] = useState("");

  const { data: templates = [], isLoading } = useQuery<Template[]>({
    queryKey: ["/api/component-templates"],
    enabled: open,
  });

  const suggestMutation = useMutation({
    mutationFn: async (description: string) => {
      const res = await apiRequest("POST", "/api/projects/0/template-suggest", { description });
      return res.json();
    },
    onSuccess: (data: { templateIds?: string[] }) => {
      if (data.templateIds) {
        setSelectedIds(data.templateIds);
      }
    },
  });

  const toggleTemplate = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleCompose = () => {
    if (selectedIds.length > 0 && projectName.trim()) {
      onSelectTemplates(selectedIds, projectName.trim());
    }
  };

  const handleSuggest = () => {
    if (suggestInput.trim()) {
      suggestMutation.mutate(suggestInput.trim());
    }
  };

  const grouped = templates.reduce<Record<string, Template[]>>((acc, t) => {
    const cat = t.category || "Other";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(t);
    return acc;
  }, {});

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl h-[80vh] flex flex-col p-0" data-testid="dialog-template-selector">
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Layout className="w-5 h-5" />
            Start from Template
          </DialogTitle>
          <DialogDescription>
            Select one or more templates to compose your project, then hit Compose & Build.
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-3 border-b shrink-0 space-y-3">
          <Input
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder="Project name"
            data-testid="input-template-project-name"
          />

          <div className="flex items-center gap-2">
            <Input
              value={suggestInput}
              onChange={(e) => setSuggestInput(e.target.value)}
              placeholder="Describe what you want to build..."
              className="flex-1"
              data-testid="input-template-suggest"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSuggest();
                }
              }}
            />
            <Button
              variant="outline"
              onClick={handleSuggest}
              disabled={suggestMutation.isPending || !suggestInput.trim()}
              data-testid="button-suggest-templates"
            >
              {suggestMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span className="ml-1.5">Suggest for me</span>
            </Button>
          </div>
        </div>

        <ScrollArea className="flex-1 px-6 py-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : templates.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              No templates available
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(grouped).map(([category, categoryTemplates]) => (
                <div key={category}>
                  <h3 className="text-sm font-medium text-muted-foreground mb-3">{category}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {categoryTemplates.map((template) => {
                      const isSelected = selectedIds.includes(template.id);
                      return (
                        <Card
                          key={template.id}
                          className={`p-4 cursor-pointer toggle-elevate ${isSelected ? "toggle-elevated" : ""}`}
                          onClick={() => toggleTemplate(template.id)}
                          data-testid={`card-template-${template.id}`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <span className="font-semibold text-sm">{template.name}</span>
                            {isSelected && (
                              <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3 text-primary-foreground" />
                              </div>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                            {template.description}
                          </p>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge variant="outline" className="no-default-hover-elevate">
                              {template.category}
                            </Badge>
                            <Badge
                              variant="secondary"
                              className={`no-default-hover-elevate border ${getComplexityColor(template.complexity)}`}
                            >
                              {template.complexity}
                            </Badge>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>

        <div className="px-6 py-4 border-t flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-muted-foreground">
            {selectedIds.length > 0
              ? `${selectedIds.length} template${selectedIds.length !== 1 ? "s" : ""} selected`
              : "Select templates to get started"}
          </p>
          <Button
            onClick={handleCompose}
            disabled={selectedIds.length === 0 || !projectName.trim()}
            data-testid="button-compose-build"
          >
            <Layout className="w-4 h-4 mr-2" />
            Compose & Build
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
