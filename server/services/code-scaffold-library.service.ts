import { BaseService } from "../lib/base-service";

interface Scaffold {
  id: string;
  name: string;
  category: string;
  description: string;
  code: string;
  keywords: string[];
  successRate: number;
  useCount: number;
}

interface ScaffoldMatch {
  scaffold: Scaffold;
  relevance: number;
  reason: string;
}

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  dashboard: ["dashboard", "analytics", "chart", "stats", "metric", "widget", "graph", "report"],
  ecommerce: ["store", "shop", "cart", "checkout", "product", "order", "payment", "ecommerce", "e-commerce"],
  chat: ["chat", "message", "messaging", "real-time", "conversation", "socket"],
  crud: ["crud", "create", "read", "update", "delete", "manage", "list", "table", "admin"],
  blog: ["blog", "article", "post", "publish", "content", "markdown", "editor"],
  form: ["form", "wizard", "step", "validation", "survey", "input", "multi-step"],
  auth: ["auth", "login", "signup", "register", "password", "session"],
  landing: ["landing", "hero", "cta", "testimonial", "pricing"],
};

const BUILTIN_SCAFFOLDS: Scaffold[] = [
  {
    id: "dashboard-stats",
    name: "Stats Dashboard",
    category: "dashboard",
    description: "Dashboard with stats cards and charts",
    code: "```tsx\nfunction Dashboard() {\n  return <div className=\"grid gap-4\">\n    <StatsCard />\n  </div>\n}\n```",
    keywords: ["dashboard", "stats", "cards", "analytics"],
    successRate: 0.85,
    useCount: 0,
  },
  {
    id: "ecommerce-product",
    name: "Product Card Grid",
    category: "ecommerce",
    description: "Product listing with cards",
    code: "```tsx\nfunction ProductGrid({ products }) {\n  return <div className=\"grid grid-cols-3 gap-4\">\n    {products.map(p => <ProductCard key={p.id} {...p} />)}\n  </div>\n}\n```",
    keywords: ["product", "card", "grid", "ecommerce"],
    successRate: 0.80,
    useCount: 0,
  },
  {
    id: "chat-interface",
    name: "Chat Interface",
    category: "chat",
    description: "Real-time chat UI",
    code: "```tsx\nfunction ChatUI({ messages }) {\n  return <div className=\"flex flex-col h-full\">\n    <MessageList messages={messages} />\n    <ChatInput />\n  </div>\n}\n```",
    keywords: ["chat", "message", "real-time"],
    successRate: 0.82,
    useCount: 0,
  },
  {
    id: "crud-table",
    name: "CRUD Data Table",
    category: "crud",
    description: "Data table with CRUD operations",
    code: "```tsx\nfunction DataTable({ items, onEdit, onDelete }) {\n  return <table>\n    <tbody>{items.map(item => <Row key={item.id} {...item} />)}</tbody>\n  </table>\n}\n```",
    keywords: ["crud", "table", "manage", "list", "data"],
    successRate: 0.88,
    useCount: 0,
  },
  {
    id: "blog-editor",
    name: "Blog Editor",
    category: "blog",
    description: "Blog post editor with markdown",
    code: "```tsx\nfunction BlogEditor({ post, onSave }) {\n  return <div>\n    <input placeholder=\"Title\" />\n    <MarkdownEditor />\n    <button onClick={onSave}>Publish</button>\n  </div>\n}\n```",
    keywords: ["blog", "editor", "markdown", "article", "publish"],
    successRate: 0.78,
    useCount: 0,
  },
  {
    id: "form-wizard",
    name: "Multi-Step Form",
    category: "form",
    description: "Multi-step form wizard",
    code: "```tsx\nfunction FormWizard({ steps }) {\n  const [step, setStep] = useState(0);\n  return <div>\n    <StepIndicator current={step} total={steps.length} />\n    {steps[step]}\n  </div>\n}\n```",
    keywords: ["form", "wizard", "step", "multi-step", "validation", "survey"],
    successRate: 0.75,
    useCount: 0,
  },
  {
    id: "auth-login",
    name: "Login Page",
    category: "auth",
    description: "Authentication login form",
    code: "```tsx\nfunction LoginPage() {\n  return <form>\n    <input type=\"email\" />\n    <input type=\"password\" />\n    <button>Login</button>\n  </form>\n}\n```",
    keywords: ["auth", "login", "email", "password"],
    successRate: 0.90,
    useCount: 0,
  },
];

class CodeScaffoldLibraryService extends BaseService {
  private static instance: CodeScaffoldLibraryService;
  private scaffolds: Scaffold[] = [...BUILTIN_SCAFFOLDS];

  private constructor() {
    super("CodeScaffoldLibraryService");
  }

  static getInstance(): CodeScaffoldLibraryService {
    if (!CodeScaffoldLibraryService.instance) {
      CodeScaffoldLibraryService.instance = new CodeScaffoldLibraryService();
    }
    return CodeScaffoldLibraryService.instance;
  }

  destroy(): void {
    this.log("Shutting down CodeScaffoldLibraryService");
  }

  classifyPrompt(prompt: string): string[] {
    const lower = prompt.toLowerCase();
    const scores: [string, number][] = [];

    for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
      const matchCount = keywords.filter((kw) => lower.includes(kw)).length;
      if (matchCount > 0) scores.push([category, matchCount]);
    }

    scores.sort((a, b) => b[1] - a[1]);
    const result = scores.slice(0, 3).map((s) => s[0]);
    return result.length > 0 ? result : ["general"];
  }

  findRelevantScaffolds(prompt: string, maxResults = 5): ScaffoldMatch[] {
    const lower = prompt.toLowerCase();
    const words = lower.split(/\s+/);
    const matches: ScaffoldMatch[] = [];

    for (const scaffold of this.scaffolds) {
      let relevance = 0;
      const matchedKeywords: string[] = [];

      for (const kw of scaffold.keywords) {
        if (lower.includes(kw)) {
          relevance += 2;
          matchedKeywords.push(kw);
        }
      }

      for (const word of words) {
        if (scaffold.name.toLowerCase().includes(word)) relevance += 1;
        if (scaffold.description.toLowerCase().includes(word)) relevance += 0.5;
      }

      if (relevance > 0) {
        matches.push({
          scaffold,
          relevance,
          reason: matchedKeywords.length > 0
            ? `Matches keywords: ${matchedKeywords.join(", ")}`
            : `Partial match with ${scaffold.name}`,
        });
      }
    }

    matches.sort((a, b) => b.relevance - a.relevance);
    return matches.slice(0, maxResults);
  }

  buildScaffoldPromptInjection(prompt: string, tokenBudget = 2000): string {
    const matches = this.findRelevantScaffolds(prompt, 3);
    if (matches.length === 0) return "";

    let result = "## Reference Code Scaffolds\n\n";

    for (const match of matches) {
      const entry = `### ${match.scaffold.name}\n${match.scaffold.code}\n\n`;
      if (this.estimateTokens(result + entry) > tokenBudget) break;
      result += entry;
    }

    return result;
  }

  private estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  recordOutcome(scaffoldId: string, success: boolean): void {
    const scaffold = this.scaffolds.find((s) => s.id === scaffoldId);
    if (!scaffold) return;
    scaffold.useCount++;
    const adjustment = success ? 0.01 : -0.01;
    scaffold.successRate = Math.max(0, Math.min(1, scaffold.successRate + adjustment));
  }

  getAll(): Scaffold[] {
    return this.scaffolds;
  }

  getByCategory(category: string): Scaffold[] {
    return this.scaffolds.filter((s) => s.category === category);
  }

  getStats(): { total: number; byCategory: Record<string, number>; topUsed: Scaffold[] } {
    const byCategory: Record<string, number> = {};
    for (const s of this.scaffolds) {
      byCategory[s.category] = (byCategory[s.category] || 0) + 1;
    }
    const topUsed = [...this.scaffolds].sort((a, b) => b.useCount - a.useCount).slice(0, 5);
    return { total: this.scaffolds.length, byCategory, topUsed };
  }
}

export const codeScaffoldLibraryService = CodeScaffoldLibraryService.getInstance();
