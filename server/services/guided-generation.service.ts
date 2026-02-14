import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";

interface GuidedQuestion {
  id: string;
  question: string;
  type: "choice" | "multiselect" | "text" | "boolean";
  options?: string[];
  default?: string | string[] | boolean;
  relevanceKeywords: string[];
  promptTemplate: string;
}

interface WizardStep {
  id: string;
  title: string;
  description: string;
  questions: GuidedQuestion[];
}

interface WizardSession {
  id: string;
  originalPrompt: string;
  detectedCategory: string;
  steps: WizardStep[];
  answers: Record<string, string | string[] | boolean>;
  refinedPrompt: string;
  createdAt: number;
}

interface AmbiguityAnalysis {
  isAmbiguous: boolean;
  ambiguityScore: number;
  missingDetails: string[];
  suggestedQuestions: GuidedQuestion[];
  category: string;
}

const QUESTION_BANK: GuidedQuestion[] = [
  {
    id: "color-scheme",
    question: "What color scheme should the design use?",
    type: "choice",
    options: ["Modern Blue", "Dark & Minimal", "Warm & Earthy", "Bold & Colorful", "Professional Gray", "Custom"],
    default: "Modern Blue",
    relevanceKeywords: ["app", "website", "page", "dashboard", "landing"],
    promptTemplate: "Use a {value} color scheme throughout the design.",
  },
  {
    id: "layout-style",
    question: "What layout style do you prefer?",
    type: "choice",
    options: ["Clean & Spacious", "Dense & Information-rich", "Card-based", "List-based", "Magazine-style"],
    default: "Clean & Spacious",
    relevanceKeywords: ["app", "dashboard", "page", "layout"],
    promptTemplate: "Use a {value} layout style.",
  },
  {
    id: "features-todo",
    question: "What features should the todo list include?",
    type: "multiselect",
    options: ["Categories/Tags", "Due Dates", "Priority Levels", "Search/Filter", "Drag & Drop", "Completion Stats", "Dark Mode"],
    relevanceKeywords: ["todo", "task", "checklist", "to-do"],
    promptTemplate: "Include these features: {value}.",
  },
  {
    id: "features-ecommerce",
    question: "What e-commerce features do you need?",
    type: "multiselect",
    options: ["Product Grid", "Shopping Cart", "Search", "Categories", "Wishlist", "Reviews", "Pricing Display"],
    relevanceKeywords: ["shop", "store", "ecommerce", "e-commerce", "product", "shopping"],
    promptTemplate: "Include these e-commerce features: {value}.",
  },
  {
    id: "features-dashboard",
    question: "What should the dashboard display?",
    type: "multiselect",
    options: ["Charts/Graphs", "KPI Cards", "Data Tables", "Recent Activity", "User Stats", "Notifications", "Quick Actions"],
    relevanceKeywords: ["dashboard", "admin", "analytics", "stats", "metrics"],
    promptTemplate: "The dashboard should include: {value}.",
  },
  {
    id: "auth-needed",
    question: "Should it have login/signup functionality?",
    type: "boolean",
    default: false,
    relevanceKeywords: ["app", "application", "platform", "portal", "system"],
    promptTemplate: "{value:true=Include a login/signup flow with form validation.|false=No authentication needed.}",
  },
  {
    id: "dark-mode",
    question: "Should it support dark mode?",
    type: "boolean",
    default: true,
    relevanceKeywords: ["app", "website", "dashboard", "page"],
    promptTemplate: "{value:true=Include a dark/light mode toggle.|false=Light mode only.}",
  },
  {
    id: "responsive",
    question: "Does it need to be mobile-responsive?",
    type: "boolean",
    default: true,
    relevanceKeywords: ["app", "website", "page", "landing"],
    promptTemplate: "{value:true=Make it fully responsive for mobile, tablet, and desktop.|false=Desktop-only layout is fine.}",
  },
  {
    id: "data-source",
    question: "Where should the data come from?",
    type: "choice",
    options: ["Mock/sample data built in", "API endpoint (I'll provide)", "User enters data", "Static content"],
    default: "Mock/sample data built in",
    relevanceKeywords: ["list", "table", "dashboard", "data", "crud", "display"],
    promptTemplate: "Data source: {value}.",
  },
  {
    id: "page-count",
    question: "How many pages or views should it have?",
    type: "choice",
    options: ["Single page", "2-3 pages", "4-6 pages", "7+ pages"],
    default: "Single page",
    relevanceKeywords: ["app", "application", "website", "platform", "multi-page"],
    promptTemplate: "The application should have {value}.",
  },
  {
    id: "form-fields",
    question: "What fields should the form include?",
    type: "text",
    relevanceKeywords: ["form", "contact", "signup", "registration", "survey", "feedback"],
    promptTemplate: "The form should include these fields: {value}.",
  },
  {
    id: "branding",
    question: "What is the name/brand for this project?",
    type: "text",
    relevanceKeywords: ["landing", "website", "app", "brand", "company"],
    promptTemplate: 'The project/brand name is "{value}".',
  },
  {
    id: "features-chat",
    question: "What chat features do you need?",
    type: "multiselect",
    options: ["Message history", "User avatars", "Typing indicators", "Timestamps", "Emoji support", "File attachments", "Read receipts"],
    relevanceKeywords: ["chat", "messaging", "conversation", "messenger"],
    promptTemplate: "Include these chat features: {value}.",
  },
  {
    id: "features-calendar",
    question: "What calendar features do you need?",
    type: "multiselect",
    options: ["Month view", "Week view", "Day view", "Event creation", "Color-coded events", "Recurring events"],
    relevanceKeywords: ["calendar", "schedule", "event", "planner", "booking"],
    promptTemplate: "Include these calendar features: {value}.",
  },
];

class GuidedGenerationService extends BaseService {
  private static instance: GuidedGenerationService | undefined;
  private sessions: Map<string, WizardSession> = new Map();

  private constructor() {
    super("GuidedGenerationService");
  }

  static getInstance(): GuidedGenerationService {
    if (!GuidedGenerationService.instance) {
      GuidedGenerationService.instance = new GuidedGenerationService();
    }
    return GuidedGenerationService.instance;
  }

  destroy(): void {}

  protected async doInitialize(): Promise<void> {
    this.log("Guided generation service initialized", { questions: QUESTION_BANK.length });
  }

  protected async doShutdown(): Promise<void> {
    this.sessions.clear();
  }

  analyzeAmbiguity(prompt: string): AmbiguityAnalysis {
    const lower = prompt.toLowerCase();
    const words = lower.split(/\s+/).length;
    const missingDetails: string[] = [];
    let ambiguityScore = 0;

    if (words < 10) ambiguityScore += 3;
    else if (words < 20) ambiguityScore += 1;

    if (!/\b(color|theme|style|design|blue|red|dark|light|modern|minimal)\b/.test(lower)) {
      missingDetails.push("design style/color scheme");
      ambiguityScore += 1;
    }

    if (!/\b(page|view|screen|section|layout|single|multi)\b/.test(lower)) {
      missingDetails.push("page structure");
      ambiguityScore += 1;
    }

    if (/\b(app|application|tool|platform|system)\b/.test(lower)) {
      if (!/\b(feature|include|with|support|have)\b/.test(lower)) {
        missingDetails.push("specific features");
        ambiguityScore += 2;
      }
    }

    if (/\b(form|input|data|list|table)\b/.test(lower)) {
      if (!/\b(field|column|name|email|title|price)\b/.test(lower)) {
        missingDetails.push("data fields/columns");
        ambiguityScore += 1;
      }
    }

    if (!/\b(responsive|mobile|desktop|tablet)\b/.test(lower)) {
      missingDetails.push("responsive requirements");
      ambiguityScore += 0.5;
    }

    const category = this.detectCategory(lower);
    const relevantQuestions = this.getRelevantQuestions(lower, category);

    return {
      isAmbiguous: ambiguityScore >= 3,
      ambiguityScore: Math.min(ambiguityScore, 10),
      missingDetails,
      suggestedQuestions: relevantQuestions.slice(0, 5),
      category,
    };
  }

  createSession(prompt: string): WizardSession {
    const analysis = this.analyzeAmbiguity(prompt);
    const sessionId = `wizard_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;

    const steps: WizardStep[] = [];
    const questions = analysis.suggestedQuestions;

    if (questions.length > 0) {
      const designQuestions = questions.filter(q => ["color-scheme", "layout-style", "dark-mode", "responsive"].includes(q.id));
      const featureQuestions = questions.filter(q => q.id.startsWith("features-") || q.id === "auth-needed" || q.id === "page-count");
      const detailQuestions = questions.filter(q => ["form-fields", "branding", "data-source"].includes(q.id));

      if (designQuestions.length > 0) {
        steps.push({
          id: "design",
          title: "Design Preferences",
          description: "How should it look and feel?",
          questions: designQuestions,
        });
      }

      if (featureQuestions.length > 0) {
        steps.push({
          id: "features",
          title: "Features",
          description: "What functionality do you need?",
          questions: featureQuestions,
        });
      }

      if (detailQuestions.length > 0) {
        steps.push({
          id: "details",
          title: "Details",
          description: "Any specific details?",
          questions: detailQuestions,
        });
      }
    }

    const session: WizardSession = {
      id: sessionId,
      originalPrompt: prompt,
      detectedCategory: analysis.category,
      steps,
      answers: {},
      refinedPrompt: prompt,
      createdAt: Date.now(),
    };

    this.sessions.set(sessionId, session);
    return session;
  }

  submitAnswers(sessionId: string, answers: Record<string, string | string[] | boolean>): string {
    const session = this.sessions.get(sessionId);
    if (!session) return "";

    session.answers = { ...session.answers, ...answers };

    const additions: string[] = [];
    for (const [questionId, answer] of Object.entries(answers)) {
      const question = QUESTION_BANK.find(q => q.id === questionId);
      if (!question) continue;

      let expanded = question.promptTemplate;
      if (typeof answer === "boolean") {
        const trueMatch = expanded.match(/\{value:true=([^|]+)\|false=([^}]+)\}/);
        if (trueMatch) {
          expanded = answer ? trueMatch[1] : trueMatch[2];
        } else {
          expanded = expanded.replace("{value}", answer ? "yes" : "no");
        }
      } else if (Array.isArray(answer)) {
        expanded = expanded.replace("{value}", answer.join(", "));
      } else {
        expanded = expanded.replace("{value}", answer);
      }

      additions.push(expanded);
    }

    session.refinedPrompt = `${session.originalPrompt}\n\nAdditional requirements:\n${additions.map(a => `- ${a}`).join("\n")}`;
    return session.refinedPrompt;
  }

  getSession(sessionId: string): WizardSession | undefined {
    return this.sessions.get(sessionId);
  }

  private detectCategory(prompt: string): string {
    const categories: Record<string, string[]> = {
      "todo-app": ["todo", "task", "checklist", "to-do"],
      "ecommerce": ["shop", "store", "ecommerce", "e-commerce", "product", "shopping", "cart"],
      "dashboard": ["dashboard", "admin", "analytics", "stats", "metrics", "panel"],
      "landing-page": ["landing", "homepage", "marketing", "hero", "testimonial"],
      "chat-app": ["chat", "messaging", "conversation", "messenger"],
      "form": ["form", "contact", "survey", "feedback", "registration"],
      "calendar": ["calendar", "schedule", "event", "planner", "booking"],
      "portfolio": ["portfolio", "resume", "cv", "personal"],
      "blog": ["blog", "article", "post", "cms", "content"],
      "social": ["social", "feed", "profile", "follow", "like", "share"],
    };

    for (const [category, keywords] of Object.entries(categories)) {
      if (keywords.some(kw => prompt.includes(kw))) return category;
    }
    return "general";
  }

  private getRelevantQuestions(prompt: string, category: string): GuidedQuestion[] {
    return QUESTION_BANK.filter(q =>
      q.relevanceKeywords.some(kw => prompt.includes(kw)) ||
      q.relevanceKeywords.includes(category)
    );
  }
}

export const guidedGenerationService = lazyService(() => GuidedGenerationService.getInstance());
export type { GuidedQuestion, WizardStep, WizardSession, AmbiguityAnalysis };
