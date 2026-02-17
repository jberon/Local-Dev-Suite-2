import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sparkles,
  Star,
  Layout,
  Palette,
  Database,
  MousePointer,
  Smartphone,
  ChevronRight,
  Wand2,
  X,
  Check,
  BookTemplate,
  LayoutDashboard,
  ShoppingCart,
  MessageSquare,
  Shield,
  BookOpen,
  Rocket,
} from "lucide-react";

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

function analyzePrompt(prompt: string): ElementAnalysis[] {
  const lowerPrompt = prompt.toLowerCase();

  return ELEMENT_CATEGORIES.map((category) => ({
    ...category,
    detected: category.keywords.some((keyword) => lowerPrompt.includes(keyword)),
  }));
}

function calculateQualityScore(analysis: ElementAnalysis[]): number {
  const detectedCount = analysis.filter((a) => a.detected).length;
  return Math.ceil((detectedCount / analysis.length) * 5);
}

export function GuidedPromptEnhancer({
  currentPrompt,
  onEnhancePrompt,
  onSelectTemplate,
  isVisible,
  onClose,
}: GuidedPromptEnhancerProps) {
  const [expandedTemplate, setExpandedTemplate] = useState<string | null>(null);

  const analysis = useMemo(() => analyzePrompt(currentPrompt), [currentPrompt]);
  const qualityScore = useMemo(() => calculateQualityScore(analysis), [analysis]);
  const hasMissingElements = useMemo(
    () => analysis.some((a) => !a.detected),
    [analysis]
  );

  const handleChipClick = (chipText: string) => {
    const enhanced = currentPrompt ? `${currentPrompt} ${chipText}` : chipText;
    onEnhancePrompt(enhanced);
  };

  const handleTemplateSelect = (templatePrompt: string) => {
    onSelectTemplate(templatePrompt);
    onClose();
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
              <h3 className="font-semibold text-sm">Prompt Enhancement</h3>
              <p id="prompt-enhancer-desc" className="sr-only">Analyze and enhance your prompt with suggestions for layout, styling, data, interactivity, and responsiveness</p>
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
            <ScrollArea className="h-auto">
              <div className="space-y-4 pr-4">
                {/* Section 1: Prompt Analysis */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-semibold uppercase text-muted-foreground">
                      Analysis
                    </h4>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3 w-3 ${
                            i < qualityScore
                              ? "fill-yellow-500 text-yellow-500"
                              : "text-muted-foreground/30"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {analysis.map((item) => (
                      <div key={item.category} className="flex items-center gap-2">
                        {item.detected ? (
                          <Badge
                            variant="secondary"
                            className="no-default-active-elevate gap-1 bg-green-500/10 text-green-700 dark:text-green-400 border-green-200 dark:border-green-900"
                            data-testid={`badge-included-${item.category}`}
                          >
                            <Check className="h-3 w-3" />
                            {item.category}
                          </Badge>
                        ) : (
                          <Badge
                            variant="secondary"
                            className="no-default-active-elevate gap-1 bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900"
                            data-testid={`badge-missing-${item.category}`}
                          >
                            {item.category}
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Section 2: Quick-Add Chips */}
                {hasMissingElements && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase text-muted-foreground mb-3">
                      Suggested Enhancements
                    </h4>
                    <div className="space-y-3">
                      {analysis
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
              Start typing a prompt above to see analysis and suggestions
            </div>
          )}

          {/* Section 3: Template Starters */}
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
