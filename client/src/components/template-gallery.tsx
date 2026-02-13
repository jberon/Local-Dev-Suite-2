import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ListTodo, Calculator, CloudSun, Utensils, Brain,
  ShoppingCart, Users, LayoutDashboard, Newspaper, Briefcase,
  Rocket, MessageCircle, BarChart3, Store, Activity,
  Sparkles, ArrowRight,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { PromptTemplate } from "@shared/schema";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  "list-todo": ListTodo,
  "calculator": Calculator,
  "cloud-sun": CloudSun,
  "utensils": Utensils,
  "brain": Brain,
  "shopping-cart": ShoppingCart,
  "users": Users,
  "layout-dashboard": LayoutDashboard,
  "newspaper": Newspaper,
  "briefcase": Briefcase,
  "rocket": Rocket,
  "message-circle": MessageCircle,
  "bar-chart-3": BarChart3,
  "store": Store,
  "activity": Activity,
};

const DIFFICULTY_COLORS: Record<string, string> = {
  beginner: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  intermediate: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  advanced: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20",
};

const CATEGORY_LABELS: Record<string, string> = {
  all: "All",
  dashboard: "Dashboards",
  ecommerce: "E-Commerce",
  social: "Social",
  productivity: "Productivity",
  landing: "Landing Pages",
  portfolio: "Portfolio",
  utility: "Utilities",
  game: "Games",
};

interface TemplateGalleryProps {
  onSelectTemplate: (prompt: string) => void;
}

export function TemplateGallery({ onSelectTemplate }: TemplateGalleryProps) {
  const [activeCategory, setActiveCategory] = useState("all");

  const { data: templates = [], isLoading } = useQuery<PromptTemplate[]>({
    queryKey: ["/api/templates"],
  });

  const useMut = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/templates/${id}/use`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
    },
  });

  const filtered = activeCategory === "all"
    ? templates
    : templates.filter(t => t.category === activeCategory);

  const categories = ["all", ...Array.from(new Set(templates.map(t => t.category)))];

  const handleSelect = (template: PromptTemplate) => {
    useMut.mutate(template.id);
    onSelectTemplate(template.prompt);
  };

  if (isLoading) {
    return (
      <div className="w-full max-w-[900px] mt-8">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="h-4 w-4 text-primary" />
          <h2 className="text-lg font-semibold text-foreground" data-testid="text-templates-heading">Templates</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <Skeleton key={i} className="h-28 rounded-md" />
          ))}
        </div>
      </div>
    );
  }

  if (templates.length === 0) return null;

  return (
    <div className="w-full max-w-[900px] mt-8" data-testid="template-gallery">
      <div className="flex items-center justify-between gap-2 mb-4 px-1 flex-wrap">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <h2 className="text-lg font-semibold text-foreground" data-testid="text-templates-heading">Templates</h2>
          <Badge variant="secondary" className="text-xs" data-testid="badge-template-count">
            {templates.length}
          </Badge>
        </div>
      </div>

      <Tabs value={activeCategory} onValueChange={setActiveCategory} className="mb-4">
        <TabsList className="h-auto p-1 bg-muted/50 rounded-lg flex-wrap gap-1">
          {categories.map(cat => (
            <TabsTrigger
              key={cat}
              value={cat}
              className="text-xs rounded-md px-2.5 py-1.5 data-[state=active]:bg-background data-[state=active]:shadow-sm"
              data-testid={`tab-category-${cat}`}
            >
              {CATEGORY_LABELS[cat] || cat}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map((template) => {
          const IconComp = ICON_MAP[template.icon] || Sparkles;
          return (
            <Card
              key={template.id}
              className="overflow-visible cursor-pointer hover-elevate active-elevate-2 transition-all group"
              onClick={() => handleSelect(template)}
              data-testid={`card-template-${template.id}`}
            >
              <div className="p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center justify-center w-8 h-8 rounded-md bg-primary/10">
                      <IconComp className="h-4 w-4 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-medium text-foreground truncate" data-testid={`text-template-name-${template.id}`}>
                        {template.name}
                      </h3>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/0 group-hover:text-muted-foreground transition-colors flex-shrink-0 mt-1" />
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2" data-testid={`text-template-desc-${template.id}`}>
                  {template.description}
                </p>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Badge
                    variant="secondary"
                    className={`text-[10px] px-1.5 py-0 border ${DIFFICULTY_COLORS[template.difficulty]}`}
                    data-testid={`badge-difficulty-${template.id}`}
                  >
                    {template.difficulty}
                  </Badge>
                  {template.usageCount > 0 && (
                    <span className="text-[10px] text-muted-foreground" data-testid={`text-usage-${template.id}`}>
                      {template.usageCount} uses
                    </span>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
