import { useState, useMemo } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sparkles,
  Layout,
  Palette,
  Database,
  MousePointer,
  Smartphone,
  ChevronRight,
  Wand2,
  X,
  Check,
  LayoutDashboard,
  ShoppingCart,
  MessageSquare,
  Shield,
  BookOpen,
  Rocket,
  Circle,
  CheckCircle2,
  Target,
  ListOrdered,
  Eye,
  Compass,
  RefreshCw,
} from "lucide-react";
import { analyzeClear, type ClearDimension } from "@/lib/clear-analysis";
import { apiRequest } from "@/lib/queryClient";
import { useWorkspace } from "@/contexts/workspace-context";

interface GuidedPromptEnhancerProps {
  currentPrompt: string;
  onEnhancePrompt: (enhanced: string) => void;
  onSelectTemplate: (template: string) => void;
  isVisible: boolean;
  onClose: () => void;
}

interface ElementAnalysis {
  category: string;
  icon: typeof Layout;
  keywords: string[];
  detected: boolean;
  chips: string[];
}

interface Template {
  name: string;
  icon: typeof LayoutDashboard;
  description: string;
  prompt: string;
}

const ELEMENT_CATEGORIES: ElementAnalysis[] = [
  {
    category: "Layout/Structure",
    icon: Layout,
    keywords: ["layout", "grid", "flex", "sidebar", "header", "footer", "nav", "navigation"],
    detected: false,
    chips: [
      "with sidebar navigation",
      "with header and footer",
      "with grid layout",
      "with tabs",
      "with cards",
    ],
  },
  {
    category: "Styling",
    icon: Palette,
    keywords: ["color", "theme", "dark mode", "font", "style", "design", "gradient", "animation"],
    detected: false,
    chips: [
      "with dark mode support",
      "with modern design",
      "with gradients",
      "with animations",
      "with consistent spacing",
    ],
  },
  {
    category: "Data",
    icon: Database,
    keywords: ["api", "database", "state", "form", "data", "fetch", "request", "validation"],
    detected: false,
    chips: [
      "with mock data",
      "with form validation",
      "with API integration",
      "with search functionality",
      "with pagination",
    ],
  },
  {
    category: "Interactivity",
    icon: MousePointer,
    keywords: ["button", "click", "navigation", "modal", "dialog", "interact", "tooltip", "hover"],
    detected: false,
    chips: [
      "with hover effects",
      "with modal dialogs",
      "with toast notifications",
      "with drag and drop",
    ],
  },
  {
    category: "Responsiveness",
    icon: Smartphone,
    keywords: ["mobile", "responsive", "breakpoint", "tablet", "adapt", "screen"],
    detected: false,
    chips: ["mobile responsive", "with breakpoints for tablet", "with adaptive layout"],
  },
];

const TEMPLATES: Template[] = [
  {
    name: "Dashboard",
    icon: LayoutDashboard,
    description:
      "Modern dashboard with sidebar navigation, data cards showing key metrics, charts, and data table with search and pagination. Includes dark mode support.",
    prompt:
      "Build a modern dashboard with sidebar navigation, data cards showing key metrics, charts, and a data table with search and pagination. Include dark mode support.",
  },
  {
    name: "Landing Page",
    icon: Rocket,
    description:
      "Landing page with hero section, features grid, testimonials carousel, pricing table, and contact form. Mobile responsive with smooth scroll animations.",
    prompt:
      "Create a landing page with hero section, features grid, testimonials carousel, pricing table, and a contact form. Make it mobile responsive with smooth scroll animations.",
  },
  {
    name: "E-commerce",
    icon: ShoppingCart,
    description:
      "E-commerce product listing page with filters sidebar, product cards with images and prices, shopping cart, and checkout form with validation.",
    prompt:
      "Build an e-commerce product listing page with filters sidebar, product cards with images and prices, shopping cart, and checkout form with validation.",
  },
  {
    name: "Social Feed",
    icon: MessageSquare,
    description:
      "Social media feed with post cards, like/comment interactions, user avatars, infinite scroll, and a compose post modal.",
    prompt:
      "Create a social media feed with post cards, like/comment interactions, user avatars, infinite scroll, and a compose post modal.",
  },
  {
    name: "Admin Panel",
    icon: Shield,
    description:
      "Admin panel with sidebar navigation, user management table with CRUD operations, analytics charts, and settings page. Includes search and role-based access indicators.",
    prompt:
      "Build an admin panel with sidebar navigation, user management table with CRUD operations, analytics charts, and settings page. Include search and role-based access indicators.",
  },
  {
    name: "Blog",
    icon: BookOpen,
    description:
      "Blog with article list, article detail page, categories sidebar, search, and a rich text editor for creating posts.",
    prompt:
      "Create a blog with article list, article detail page, categories sidebar, search, and a rich text editor for creating posts.",
  },
];

const CLEAR_ICONS: Record<string, typeof Target> = {
  concise: Target,
  logical: ListOrdered,
  explicit: Eye,
  adaptive: Compass,
  reflective: RefreshCw,
};

function analyzeElements(prompt: string): ElementAnalysis[] {
  const lowerPrompt = prompt.toLowerCase();
  return ELEMENT_CATEGORIES.map((category) => ({
    ...category,
    detected: category.keywords.some((keyword) => lowerPrompt.includes(keyword)),
  }));
}

export function GuidedPromptEnhancer({
  currentPrompt,
  onEnhancePrompt,
  onSelectTemplate,
  isVisible,
  onClose,
}: GuidedPromptEnhancerProps) {
  const [expandedTemplate, setExpandedTemplate] = useState<string | null>(null);
  const [polishedPrompt, setPolishedPrompt] = useState<string | null>(null);

  const w = useWorkspace();
  const projectContext = useMemo(() => {
    const msgs = w.activeProject?.messages as Array<{ role: string; content: string }> | undefined;
    const recentUserMessages = msgs
      ?.filter((m) => m.role === "user")
      .slice(-5)
      .map((m) => m.content) ?? [];
    return {
      hasCode: !!w.activeProject?.generatedCode,
      hasDataModel: !!(w.activeProject?.generatedFiles?.some((f: { path: string }) => f.path.includes("schema") || f.path.includes("model"))),
      hasFiles: !!w.activeProject?.generatedFiles?.length,
      fileCount: w.activeProject?.generatedFiles?.length || 0,
      projectName: w.activeProject?.name,
      recentMessages: recentUserMessages,
    };
  }, [w.activeProject]);

  const clearAnalysis = useMemo(() => analyzeClear(currentPrompt, projectContext), [currentPrompt, projectContext]);
  const elementAnalysis = useMemo(() => analyzeElements(currentPrompt), [currentPrompt]);
  const hasMissingElements = useMemo(() => elementAnalysis.some((a) => !a.detected), [elementAnalysis]);
  const weakDimensions = useMemo(() => clearAnalysis.dimensions.filter(d => d.score === 0).map(d => d.key), [clearAnalysis]);

  const polishMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/llm/polish-prompt", {
        prompt: currentPrompt,
        weakDimensions,
        settings: w.settings,
      });
      return res.json();
    },
    onSuccess: (data: { polished: string }) => {
      setPolishedPrompt(data.polished);
    },
  });

  const handleChipClick = (chipText: string) => {
    const enhanced = currentPrompt ? `${currentPrompt} ${chipText}` : chipText;
    onEnhancePrompt(enhanced);
  };

  const handleTemplateSelect = (templatePrompt: string) => {
    onSelectTemplate(templatePrompt);
    onClose();
  };

  const handleAcceptPolished = () => {
    if (polishedPrompt) {
      onEnhancePrompt(polishedPrompt);
      setPolishedPrompt(null);
    }
  };

  const handleRejectPolished = () => {
    setPolishedPrompt(null);
  };

  if (!isVisible) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-label="Prompt Enhancement"
      aria-describedby="prompt-enhancer-desc"
      className="fixed bottom-0 left-0 right-0 max-w-3xl mx-auto z-50 animate-in slide-in-from-bottom-2"
      data-testid="guided-prompt-enhancer"
    >
      <Card className="rounded-t-lg rounded-b-none border-b-0 shadow-lg">
        <div className="p-4">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-yellow-500" />
              <h3 className="font-semibold text-sm">Prompt Coach</h3>
              <p id="prompt-enhancer-desc" className="sr-only">Analyze and enhance your prompt using the CLEAR framework</p>
            </div>
            <Button
              size="icon"
              variant="ghost"
              onClick={onClose}
              data-testid="button-close-enhancer"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {currentPrompt && (
            <ScrollArea className="h-auto max-h-[60vh]">
              <div className="space-y-4 pr-4">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-semibold uppercase text-muted-foreground">
                      CLEAR Score
                    </h4>
                    <span className={`text-xs font-semibold ${clearAnalysis.overallScore >= 4 ? "text-emerald-500" : clearAnalysis.overallScore >= 2 ? "text-amber-500" : "text-red-400"}`} data-testid="text-clear-score">
                      {clearAnalysis.overallScore}/{clearAnalysis.maxScore}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {clearAnalysis.dimensions.map((dim) => {
                      const DimIcon = CLEAR_ICONS[dim.key] || Circle;
                      const isMet = dim.score > 0;
                      return (
                        <div
                          key={dim.key}
                          className={`flex items-start gap-2.5 rounded-xl px-3 py-2 transition-colors duration-200 ${isMet ? "bg-emerald-500/5" : "bg-muted/40"}`}
                          data-testid={`clear-dimension-${dim.key}`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {isMet ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            ) : (
                              <Circle className="h-4 w-4 text-muted-foreground/40" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <DimIcon className="h-3 w-3 text-muted-foreground" />
                              <span className={`text-xs font-medium ${isMet ? "text-foreground" : "text-muted-foreground"}`}>
                                {dim.label}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground/70 mt-0.5 leading-relaxed">
                              {dim.tip}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {polishedPrompt && (
                  <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 space-y-2" data-testid="polished-prompt-preview">
                    <p className="text-xs font-medium text-primary">Polished version:</p>
                    <p className="text-sm leading-relaxed">{polishedPrompt}</p>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="default"
                        onClick={handleAcceptPolished}
                        className="h-7 text-xs rounded-lg"
                        data-testid="button-accept-polished"
                      >
                        <Check className="h-3 w-3 mr-1" />
                        Use this
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={handleRejectPolished}
                        className="h-7 text-xs rounded-lg"
                        data-testid="button-reject-polished"
                      >
                        <X className="h-3 w-3 mr-1" />
                        Keep original
                      </Button>
                    </div>
                  </div>
                )}

                {weakDimensions.length > 0 && !polishedPrompt && (
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => polishMutation.mutate()}
                      disabled={polishMutation.isPending}
                      className="h-8 text-xs rounded-lg gap-1.5"
                      data-testid="button-polish-prompt"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      {polishMutation.isPending ? "Polishing..." : "Polish my prompt"}
                    </Button>
                    {polishMutation.isError && (
                      <span className="text-xs text-red-400" data-testid="text-polish-error">Could not reach LLM</span>
                    )}
                  </div>
                )}

                {hasMissingElements && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase text-muted-foreground mb-3">
                      Quick Add
                    </h4>
                    <div className="space-y-3">
                      {elementAnalysis
                        .filter((a) => !a.detected)
                        .map((item) => (
                          <div key={item.category}>
                            <div className="flex items-center gap-2 mb-2">
                              <item.icon className="h-3.5 w-3.5 text-muted-foreground" />
                              <span className="text-xs font-medium text-muted-foreground">
                                {item.category}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {item.chips.map((chip) => (
                                <Button
                                  key={chip}
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleChipClick(chip)}
                                  data-testid={`chip-${item.category}-${chip}`}
                                  className="text-xs h-7 rounded-md"
                                >
                                  {chip}
                                </Button>
                              ))}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}

          {!currentPrompt && (
            <div className="text-xs text-muted-foreground text-center py-2">
              Start typing a prompt above to see CLEAR analysis and coaching
            </div>
          )}

          <div className="mt-4 pt-4 border-t">
            <h4 className="text-xs font-semibold uppercase text-muted-foreground mb-3">
              Templates
            </h4>
            <ScrollArea className="w-full">
              <div className="flex gap-2 pb-2">
                {TEMPLATES.map((template) => {
                  const Icon = template.icon;
                  const isExpanded = expandedTemplate === template.name;

                  return (
                    <div key={template.name} className="flex-shrink-0">
                      <Card
                        className={`hover-elevate cursor-pointer p-3 rounded-md border transition-all ${
                          isExpanded ? "w-56" : "w-40"
                        }`}
                        onClick={() =>
                          isExpanded
                            ? setExpandedTemplate(null)
                            : setExpandedTemplate(template.name)
                        }
                        data-testid={`template-card-${template.name}`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Icon className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                              <span className="text-xs font-semibold">{template.name}</span>
                            </div>
                            <ChevronRight
                              className={`h-3 w-3 text-muted-foreground flex-shrink-0 transition-transform ${
                                isExpanded ? "rotate-90" : ""
                              }`}
                            />
                          </div>

                          {isExpanded ? (
                            <>
                              <p className="text-xs text-muted-foreground line-clamp-3">
                                {template.description}
                              </p>
                              <Button
                                size="sm"
                                variant="default"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTemplateSelect(template.prompt);
                                }}
                                data-testid={`button-select-template-${template.name}`}
                                className="w-full text-xs h-7 rounded-md"
                              >
                                <Wand2 className="h-3 w-3 mr-1" />
                                Use Template
                              </Button>
                            </>
                          ) : (
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {template.description}
                            </p>
                          )}
                        </div>
                      </Card>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </div>
        </div>
      </Card>
    </div>
  );
}
