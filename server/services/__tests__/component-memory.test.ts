import { describe, it, expect } from "vitest";

const STOP_WORDS = new Set([
  "the", "and", "for", "are", "but", "not", "you", "all", "can", "has",
  "her", "was", "one", "our", "out", "its", "his", "how", "man", "new",
  "now", "old", "see", "way", "who", "did", "get", "let", "say", "she",
  "too", "use", "with", "from", "that", "this", "will", "each", "make",
  "like", "have", "been", "long", "very", "when", "what", "your", "they",
  "than", "them", "then", "some", "want", "give", "most", "only", "over",
  "such", "take", "also", "into", "just", "about", "would", "there",
  "their", "could", "other", "after", "which", "these", "state", "using",
  "create", "should", "build", "component", "function", "return", "import",
  "export", "const", "react",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter(t => t.length > 2)
    .filter(t => !STOP_WORDS.has(t));
}

function extractTags(name: string, code: string): string[] {
  const tags: string[] = [];
  const lower = code.toLowerCase();

  if (lower.includes("usestate")) tags.push("stateful");
  if (lower.includes("useeffect")) tags.push("side-effects");
  if (lower.includes("fetch(") || lower.includes("axios")) tags.push("data-fetching");
  if (lower.includes("<form") || lower.includes("onsubmit")) tags.push("form");
  if (lower.includes("<table") || lower.includes("thead")) tags.push("table");
  if (lower.includes("<nav") || lower.includes("navigation")) tags.push("navigation");
  if (lower.includes("modal") || lower.includes("dialog")) tags.push("modal");
  if (lower.includes("<input") || lower.includes("<textarea")) tags.push("input");
  if (lower.includes("usecontext") || lower.includes("createcontext")) tags.push("context");
  if (lower.includes("usereducer")) tags.push("reducer");
  if (lower.includes("chart") || lower.includes("graph")) tags.push("chart");
  if (lower.includes("auth") || lower.includes("login")) tags.push("auth");
  if (lower.includes("search") || lower.includes("filter")) tags.push("search");
  if (lower.includes("card")) tags.push("card");
  if (lower.includes("grid")) tags.push("grid");
  if (lower.includes("list")) tags.push("list");

  const nameLower = name.toLowerCase();
  if (!tags.includes(nameLower) && nameLower.length > 2) {
    tags.unshift(nameLower);
  }

  return tags.slice(0, 8);
}

function inferCategory(filePath: string, name: string): string {
  const lowerPath = filePath.toLowerCase();
  const lowerName = name.toLowerCase();

  if (lowerPath.includes("/pages/") || lowerPath.endsWith(".page.tsx")) return "page";
  if (lowerName.startsWith("use") || lowerPath.includes("/hooks/")) return "hook";
  if (lowerPath.includes("/utils/") || lowerPath.includes("/lib/")) return "util";
  return "component";
}

function extractComponentName(code: string, filePath: string): string | null {
  const patterns = [
    /export\s+default\s+function\s+(\w+)/,
    /export\s+function\s+(\w+)/,
    /function\s+(\w+)\s*\(/,
    /const\s+(\w+)\s*=\s*(?:async\s*)?\(/,
  ];

  for (const pattern of patterns) {
    const match = code.match(pattern);
    if (match?.[1]) return match[1];
  }

  const fileName = filePath.split("/").pop()?.replace(/\.(tsx?|jsx?)$/, "");
  return fileName || null;
}

interface MockRow {
  successScore: number;
  starred: string;
  usageCount: number;
}

function computeRelevance(
  promptTokens: string[],
  componentTokens: string[],
  tags: string[],
  row: MockRow
): number {
  const componentSet = new Set(componentTokens);
  const tagSet = new Set(tags.map(t => t.toLowerCase()));

  let matchCount = 0;
  let tagMatchCount = 0;

  for (const token of promptTokens) {
    if (componentSet.has(token)) matchCount++;
    if (tagSet.has(token)) tagMatchCount++;
  }

  if (matchCount === 0 && tagMatchCount === 0) return 0;

  const tokenOverlap = promptTokens.length > 0 ? matchCount / promptTokens.length : 0;
  const tagBonus = tagMatchCount * 0.15;
  const successBonus = row.successScore * 0.2;
  const starBonus = row.starred === "true" ? 0.1 : 0;
  const usageBonus = Math.min(row.usageCount * 0.02, 0.1);

  return Math.min(tokenOverlap + tagBonus + successBonus + starBonus + usageBonus, 1.0);
}

describe("ComponentMemoryService logic", () => {
  describe("tokenize", () => {
    it("lowercases and splits text", () => {
      const tokens = tokenize("Login Form Component");
      expect(tokens).toContain("login");
      expect(tokens).toContain("form");
    });

    it("removes stop words", () => {
      const tokens = tokenize("the quick function export const component");
      expect(tokens).not.toContain("the");
      expect(tokens).not.toContain("function");
      expect(tokens).not.toContain("export");
      expect(tokens).not.toContain("const");
      expect(tokens).not.toContain("component");
      expect(tokens).toContain("quick");
    });

    it("removes short tokens", () => {
      const tokens = tokenize("a b cd login");
      expect(tokens).not.toContain("a");
      expect(tokens).not.toContain("b");
      expect(tokens).not.toContain("cd");
      expect(tokens).toContain("login");
    });

    it("strips special characters", () => {
      const tokens = tokenize("onClick={() => handleSubmit()}");
      expect(tokens).toContain("onclick");
      expect(tokens).toContain("handlesubmit");
    });
  });

  describe("extractTags", () => {
    it("detects stateful component", () => {
      const tags = extractTags("Counter", "const [count, setCount] = useState(0);");
      expect(tags).toContain("stateful");
    });

    it("detects form components", () => {
      const tags = extractTags("LoginForm", '<form onSubmit={handleSubmit}><input type="text" /></form>');
      expect(tags).toContain("form");
      expect(tags).toContain("input");
    });

    it("detects data-fetching", () => {
      const tags = extractTags("UserList", "fetch('/api/users').then(r => r.json())");
      expect(tags).toContain("data-fetching");
    });

    it("detects auth pattern", () => {
      const tags = extractTags("LoginPage", "function handleLogin() {}");
      expect(tags).toContain("auth");
    });

    it("prepends component name as tag", () => {
      const tags = extractTags("Dashboard", "return <div>Dashboard</div>");
      expect(tags[0]).toBe("dashboard");
    });

    it("limits to 8 tags", () => {
      const code = "useState useEffect fetch( <form <table <nav modal dialog <input useContext useReducer chart auth search card grid list";
      const tags = extractTags("TestComponent", code);
      expect(tags.length).toBeLessThanOrEqual(8);
    });
  });

  describe("inferCategory", () => {
    it("returns page for /pages/ path", () => {
      expect(inferCategory("src/pages/Dashboard.tsx", "Dashboard")).toBe("page");
    });

    it("returns page for .page.tsx extension", () => {
      expect(inferCategory("src/Dashboard.page.tsx", "Dashboard")).toBe("page");
    });

    it("returns hook for use-prefixed name", () => {
      expect(inferCategory("src/hooks/useAuth.ts", "useAuth")).toBe("hook");
    });

    it("returns hook for /hooks/ path", () => {
      expect(inferCategory("src/hooks/data.ts", "fetchData")).toBe("hook");
    });

    it("returns util for /utils/ path", () => {
      expect(inferCategory("src/utils/format.ts", "formatDate")).toBe("util");
    });

    it("returns util for /lib/ path", () => {
      expect(inferCategory("src/lib/api.ts", "apiClient")).toBe("util");
    });

    it("defaults to component", () => {
      expect(inferCategory("src/components/Header.tsx", "Header")).toBe("component");
    });
  });

  describe("extractComponentName", () => {
    it("extracts from export default function", () => {
      expect(extractComponentName("export default function Header() {}", "Header.tsx")).toBe("Header");
    });

    it("extracts from export function", () => {
      expect(extractComponentName("export function Sidebar() {}", "Sidebar.tsx")).toBe("Sidebar");
    });

    it("extracts from function declaration", () => {
      expect(extractComponentName("function MyApp() {}", "MyApp.tsx")).toBe("MyApp");
    });

    it("extracts from const arrow function", () => {
      expect(extractComponentName("const Button = () => {}", "Button.tsx")).toBe("Button");
    });

    it("falls back to filename", () => {
      expect(extractComponentName("// just a comment", "Widget.tsx")).toBe("Widget");
    });

    it("strips extension from filename fallback", () => {
      expect(extractComponentName("// nothing", "Card.component.tsx")).toBe("Card.component");
    });
  });

  describe("computeRelevance", () => {
    const baseRow: MockRow = { successScore: 0.5, starred: "false", usageCount: 2 };

    it("returns 0 when no overlap", () => {
      expect(computeRelevance(["login"], ["dashboard"], [], baseRow)).toBe(0);
    });

    it("scores token overlap", () => {
      const score = computeRelevance(["login", "form"], ["login", "form", "auth"], [], baseRow);
      expect(score).toBeGreaterThan(0);
    });

    it("adds tag bonus", () => {
      const lowBase: MockRow = { successScore: 0.1, starred: "false", usageCount: 0 };
      const withoutTag = computeRelevance(["login", "form", "auth", "dashboard"], ["login"], [], lowBase);
      const withTag = computeRelevance(["login", "form", "auth", "dashboard"], ["login"], ["login"], lowBase);
      expect(withTag).toBeGreaterThan(withoutTag);
    });

    it("adds star bonus", () => {
      const lowBase: MockRow = { successScore: 0.1, starred: "false", usageCount: 0 };
      const unstarred = computeRelevance(["login", "form", "auth", "dashboard"], ["login"], [], lowBase);
      const starred = computeRelevance(["login", "form", "auth", "dashboard"], ["login"], [], { ...lowBase, starred: "true" });
      expect(starred).toBeGreaterThan(unstarred);
    });

    it("caps at 1.0", () => {
      const score = computeRelevance(
        ["login", "form", "auth"],
        ["login", "form", "auth"],
        ["login", "form", "auth"],
        { successScore: 1.0, starred: "true", usageCount: 100 }
      );
      expect(score).toBeLessThanOrEqual(1.0);
    });

    it("adds usage bonus proportionally", () => {
      const lowBase: MockRow = { successScore: 0.1, starred: "false", usageCount: 0 };
      const lowUsage = computeRelevance(["login", "form", "auth", "dashboard"], ["login"], [], { ...lowBase, usageCount: 1 });
      const highUsage = computeRelevance(["login", "form", "auth", "dashboard"], ["login"], [], { ...lowBase, usageCount: 5 });
      expect(highUsage).toBeGreaterThan(lowUsage);
    });
  });
});
