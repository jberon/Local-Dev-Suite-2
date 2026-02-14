import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";

interface DocEntry {
  id: string;
  library: string;
  topic: string;
  keywords: string[];
  content: string;
  examples: string[];
  category: "core" | "styling" | "state" | "routing" | "forms" | "data" | "ui" | "utility";
}

interface RAGResult {
  entries: DocEntry[];
  promptAddition: string;
  tokensEstimate: number;
}

const DOC_CORPUS: DocEntry[] = [
  {
    id: "react-usestate",
    library: "React",
    topic: "useState Hook",
    keywords: ["state", "usestate", "counter", "toggle", "set", "update state"],
    category: "state",
    content: `useState returns a state variable and a setter function. Always use the setter to update state, never mutate directly. For objects/arrays, create new references.`,
    examples: [
      `const [count, setCount] = React.useState(0);\nsetCount(prev => prev + 1);`,
      `const [items, setItems] = React.useState([]);\nsetItems(prev => [...prev, newItem]);`,
      `const [form, setForm] = React.useState({ name: '', email: '' });\nsetForm(prev => ({ ...prev, name: 'John' }));`,
    ],
  },
  {
    id: "react-useeffect",
    library: "React",
    topic: "useEffect Hook",
    keywords: ["effect", "useeffect", "lifecycle", "mount", "cleanup", "side effect", "fetch data", "api call"],
    category: "core",
    content: `useEffect runs side effects after render. Pass a dependency array to control when it re-runs. Empty array = run once on mount. Return a cleanup function for subscriptions/timers.`,
    examples: [
      `React.useEffect(() => {\n  document.title = \`Count: \${count}\`;\n}, [count]);`,
      `React.useEffect(() => {\n  const timer = setInterval(() => tick(), 1000);\n  return () => clearInterval(timer);\n}, []);`,
    ],
  },
  {
    id: "react-useref",
    library: "React",
    topic: "useRef Hook",
    keywords: ["ref", "useref", "dom", "reference", "focus", "input focus"],
    category: "core",
    content: `useRef creates a mutable ref that persists across renders without causing re-renders. Use for DOM access and mutable values.`,
    examples: [
      `const inputRef = React.useRef(null);\n// Later: inputRef.current.focus();`,
    ],
  },
  {
    id: "react-usememo",
    library: "React",
    topic: "useMemo and useCallback",
    keywords: ["memo", "usememo", "usecallback", "performance", "optimization", "expensive", "computation"],
    category: "core",
    content: `useMemo memoizes expensive computations. useCallback memoizes function references. Both accept a dependency array.`,
    examples: [
      `const filtered = React.useMemo(() => items.filter(i => i.active), [items]);`,
      `const handleClick = React.useCallback((id) => { setSelected(id); }, []);`,
    ],
  },
  {
    id: "react-context",
    library: "React",
    topic: "Context API",
    keywords: ["context", "provider", "usecontext", "global state", "theme", "shared state"],
    category: "state",
    content: `Context provides a way to pass data through the component tree without prop drilling. Create with createContext, provide with Provider, consume with useContext.`,
    examples: [
      `const ThemeContext = React.createContext('light');\n\nfunction App() {\n  return (\n    <ThemeContext.Provider value="dark">\n      <ChildComponent />\n    </ThemeContext.Provider>\n  );\n}\n\nfunction ChildComponent() {\n  const theme = React.useContext(ThemeContext);\n  return <div className={theme}>Themed content</div>;\n}`,
    ],
  },
  {
    id: "react-reducer",
    library: "React",
    topic: "useReducer Hook",
    keywords: ["reducer", "usereducer", "dispatch", "action", "complex state", "state machine"],
    category: "state",
    content: `useReducer manages complex state logic with a reducer function. Better than useState for state with multiple sub-values or complex transitions.`,
    examples: [
      `function reducer(state, action) {\n  switch (action.type) {\n    case 'increment': return { count: state.count + 1 };\n    case 'decrement': return { count: state.count - 1 };\n    default: return state;\n  }\n}\nconst [state, dispatch] = React.useReducer(reducer, { count: 0 });`,
    ],
  },
  {
    id: "tailwind-layout",
    library: "Tailwind CSS",
    topic: "Layout Utilities",
    keywords: ["layout", "flex", "grid", "container", "responsive", "columns", "rows", "gap"],
    category: "styling",
    content: `Flexbox: flex, flex-row, flex-col, items-center, justify-between, gap-4. Grid: grid, grid-cols-3, col-span-2. Container: container, mx-auto, max-w-7xl. Responsive: sm:, md:, lg:, xl: prefixes.`,
    examples: [
      `<div className="flex items-center justify-between gap-4">`,
      `<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">`,
      `<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">`,
    ],
  },
  {
    id: "tailwind-spacing",
    library: "Tailwind CSS",
    topic: "Spacing & Sizing",
    keywords: ["padding", "margin", "width", "height", "spacing", "size"],
    category: "styling",
    content: `Spacing: p-4 (1rem), m-2 (0.5rem), px-6, py-3, space-x-4. Width: w-full, w-1/2, w-64. Height: h-screen, h-full, min-h-screen. Max: max-w-md, max-w-4xl.`,
    examples: [
      `<div className="p-6 m-4 max-w-lg mx-auto">`,
      `<div className="w-full md:w-1/2 lg:w-1/3 p-4">`,
    ],
  },
  {
    id: "tailwind-typography",
    library: "Tailwind CSS",
    topic: "Typography",
    keywords: ["text", "font", "heading", "title", "paragraph", "typography"],
    category: "styling",
    content: `Size: text-xs through text-9xl. Weight: font-normal, font-medium, font-semibold, font-bold. Color: text-gray-900, text-blue-600. Line: leading-tight, tracking-wide. Truncate: truncate, line-clamp-3.`,
    examples: [
      `<h1 className="text-3xl font-bold text-gray-900">Title</h1>`,
      `<p className="text-sm text-gray-500 leading-relaxed">Description text</p>`,
    ],
  },
  {
    id: "tailwind-colors",
    library: "Tailwind CSS",
    topic: "Colors & Backgrounds",
    keywords: ["color", "background", "gradient", "border color", "theme", "dark mode"],
    category: "styling",
    content: `Background: bg-white, bg-gray-100, bg-blue-500. Text: text-gray-900, text-white. Border: border-gray-200. Opacity: bg-black/50. Gradient: bg-gradient-to-r from-blue-500 to-purple-600. Dark: dark:bg-gray-900, dark:text-white.`,
    examples: [
      `<div className="bg-gradient-to-r from-blue-500 to-purple-600 text-white p-8 rounded-xl">`,
      `<div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">`,
    ],
  },
  {
    id: "tailwind-components",
    library: "Tailwind CSS",
    topic: "Component Patterns",
    keywords: ["card", "button", "badge", "avatar", "modal", "dropdown", "alert"],
    category: "ui",
    content: `Common patterns: Card (bg-white rounded-xl shadow-sm p-6 border), Button (px-4 py-2 rounded-lg font-medium), Badge (px-2 py-0.5 text-xs rounded-full), Avatar (w-10 h-10 rounded-full).`,
    examples: [
      `<div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">`,
      `<button className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors">`,
      `<span className="bg-green-100 text-green-800 text-xs px-2 py-0.5 rounded-full font-medium">Active</span>`,
    ],
  },
  {
    id: "tailwind-responsive",
    library: "Tailwind CSS",
    topic: "Responsive Design",
    keywords: ["responsive", "mobile", "tablet", "desktop", "breakpoint", "media query", "mobile-first"],
    category: "styling",
    content: `Mobile-first breakpoints: sm (640px), md (768px), lg (1024px), xl (1280px), 2xl (1536px). Stack on mobile, row on desktop: flex flex-col md:flex-row. Hide on mobile: hidden md:block.`,
    examples: [
      `<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">`,
      `<nav className="hidden md:flex items-center gap-4">`,
      `<h1 className="text-2xl md:text-4xl lg:text-5xl font-bold">`,
    ],
  },
  {
    id: "tailwind-animation",
    library: "Tailwind CSS",
    topic: "Transitions & Animation",
    keywords: ["animation", "transition", "hover", "transform", "scale", "fade", "spin", "pulse"],
    category: "styling",
    content: `Transition: transition-all duration-300 ease-in-out. Transform: hover:scale-105, hover:-translate-y-1. Built-in: animate-spin, animate-pulse, animate-bounce. Custom: transition-colors, transition-opacity.`,
    examples: [
      `<div className="transform hover:scale-105 transition-transform duration-200">`,
      `<div className="animate-spin h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full">`,
    ],
  },
  {
    id: "react-forms",
    library: "React",
    topic: "Form Handling",
    keywords: ["form", "input", "submit", "validation", "controlled", "textarea", "select", "checkbox"],
    category: "forms",
    content: `Controlled components: tie input value to state, update via onChange. Form submission: onSubmit with e.preventDefault(). Validation: check values before submit, show error messages conditionally.`,
    examples: [
      `const [email, setEmail] = React.useState('');\nconst [error, setError] = React.useState('');\n\nconst handleSubmit = (e) => {\n  e.preventDefault();\n  if (!email.includes('@')) {\n    setError('Invalid email');\n    return;\n  }\n  setError('');\n  // submit\n};\n\nreturn (\n  <form onSubmit={handleSubmit}>\n    <input value={email} onChange={e => setEmail(e.target.value)} />\n    {error && <p className="text-red-500 text-sm">{error}</p>}\n    <button type="submit">Submit</button>\n  </form>\n);`,
    ],
  },
  {
    id: "react-lists",
    library: "React",
    topic: "Lists & Keys",
    keywords: ["list", "map", "array", "key", "render list", "dynamic", "filter", "sort"],
    category: "core",
    content: `Render lists with .map(), always provide a unique key prop. Filter/sort before mapping. Use index as key only when list is static.`,
    examples: [
      `{items.map(item => (\n  <div key={item.id} className="p-4 border-b">\n    <h3>{item.title}</h3>\n    <p>{item.description}</p>\n  </div>\n))}`,
      `{items\n  .filter(item => item.active)\n  .sort((a, b) => a.name.localeCompare(b.name))\n  .map(item => <ListItem key={item.id} {...item} />)}`,
    ],
  },
  {
    id: "react-conditional",
    library: "React",
    topic: "Conditional Rendering",
    keywords: ["conditional", "if", "ternary", "show", "hide", "toggle", "switch", "render"],
    category: "core",
    content: `Ternary: condition ? <A /> : <B />. Short-circuit: condition && <A />. Early return for loading/error states. Switch for multiple states.`,
    examples: [
      `{isLoading ? <Spinner /> : <Content data={data} />}`,
      `{error && <div className="text-red-500">{error}</div>}`,
      `{items.length === 0 ? <EmptyState /> : <ItemList items={items} />}`,
    ],
  },
  {
    id: "react-events",
    library: "React",
    topic: "Event Handling",
    keywords: ["click", "submit", "change", "event", "handler", "keyboard", "mouse", "onkeydown"],
    category: "core",
    content: `Events are camelCase: onClick, onChange, onSubmit, onKeyDown. Pass function reference, not call. Access event object for details. Prevent default for forms.`,
    examples: [
      `<button onClick={() => setCount(c => c + 1)}>Increment</button>`,
      `<input onChange={(e) => setSearch(e.target.value)} value={search} />`,
      `<form onSubmit={(e) => { e.preventDefault(); handleSave(); }}>`,
    ],
  },
  {
    id: "fetch-api",
    library: "Browser API",
    topic: "Fetch & Data Loading",
    keywords: ["fetch", "api", "data", "loading", "async", "await", "request", "response", "json"],
    category: "data",
    content: `Use fetch() with async/await inside useEffect for data loading. Handle loading, error, and success states. Parse JSON response with .json().`,
    examples: [
      `const [data, setData] = React.useState(null);\nconst [loading, setLoading] = React.useState(true);\n\nReact.useEffect(() => {\n  fetch('/api/data')\n    .then(res => res.json())\n    .then(data => { setData(data); setLoading(false); })\n    .catch(err => { console.error(err); setLoading(false); });\n}, []);`,
    ],
  },
  {
    id: "react-patterns-composition",
    library: "React",
    topic: "Component Composition",
    keywords: ["component", "composition", "props", "children", "reusable", "pattern"],
    category: "core",
    content: `Build reusable components with props. Use children prop for flexible composition. Destructure props for clarity. Default props with default parameter values.`,
    examples: [
      `function Card({ title, children, className = '' }) {\n  return (\n    <div className={\`bg-white rounded-xl shadow-sm border p-6 \${className}\`}>\n      {title && <h3 className="text-lg font-semibold mb-3">{title}</h3>}\n      {children}\n    </div>\n  );\n}`,
    ],
  },
  {
    id: "localstorage",
    library: "Browser API",
    topic: "localStorage Persistence",
    keywords: ["localstorage", "persist", "save", "storage", "remember", "cache", "offline"],
    category: "data",
    content: `localStorage.setItem(key, JSON.stringify(value)) to save. JSON.parse(localStorage.getItem(key)) to read. Use in useEffect to persist state changes.`,
    examples: [
      `const [todos, setTodos] = React.useState(() => {\n  const saved = localStorage.getItem('todos');\n  return saved ? JSON.parse(saved) : [];\n});\n\nReact.useEffect(() => {\n  localStorage.setItem('todos', JSON.stringify(todos));\n}, [todos]);`,
    ],
  },
  {
    id: "hash-routing",
    library: "React",
    topic: "Hash-Based Routing",
    keywords: ["route", "router", "page", "navigation", "hash", "spa", "multi-page"],
    category: "routing",
    content: `Simple hash-based routing without external libraries. Listen to hashchange event. Parse window.location.hash. Render different components based on hash.`,
    examples: [
      `function useHash() {\n  const [hash, setHash] = React.useState(window.location.hash.slice(1) || 'home');\n  React.useEffect(() => {\n    const handler = () => setHash(window.location.hash.slice(1) || 'home');\n    window.addEventListener('hashchange', handler);\n    return () => window.removeEventListener('hashchange', handler);\n  }, []);\n  return hash;\n}\n\nfunction App() {\n  const page = useHash();\n  return (\n    <div>\n      <nav>\n        <a href="#home">Home</a>\n        <a href="#about">About</a>\n      </nav>\n      {page === 'home' && <HomePage />}\n      {page === 'about' && <AboutPage />}\n    </div>\n  );\n}`,
    ],
  },
  {
    id: "dark-mode-pattern",
    library: "React + Tailwind",
    topic: "Dark Mode Implementation",
    keywords: ["dark mode", "theme", "toggle", "dark", "light", "color scheme"],
    category: "ui",
    content: `Toggle dark class on document.documentElement. Store preference in localStorage. Use Tailwind dark: prefix for dark mode styles.`,
    examples: [
      `function useDarkMode() {\n  const [dark, setDark] = React.useState(() => localStorage.getItem('theme') === 'dark');\n  React.useEffect(() => {\n    document.documentElement.classList.toggle('dark', dark);\n    localStorage.setItem('theme', dark ? 'dark' : 'light');\n  }, [dark]);\n  return [dark, () => setDark(d => !d)];\n}`,
    ],
  },
  {
    id: "modal-pattern",
    library: "React",
    topic: "Modal/Dialog Pattern",
    keywords: ["modal", "dialog", "popup", "overlay", "portal", "close"],
    category: "ui",
    content: `Modal with overlay, body scroll lock, escape key close, click-outside close. Use fixed positioning with z-index. Animate with transitions.`,
    examples: [
      `function Modal({ isOpen, onClose, title, children }) {\n  React.useEffect(() => {\n    if (isOpen) {\n      document.body.style.overflow = 'hidden';\n      const handler = (e) => { if (e.key === 'Escape') onClose(); };\n      document.addEventListener('keydown', handler);\n      return () => { document.body.style.overflow = ''; document.removeEventListener('keydown', handler); };\n    }\n  }, [isOpen, onClose]);\n\n  if (!isOpen) return null;\n  return (\n    <div className="fixed inset-0 z-50 flex items-center justify-center">\n      <div className="fixed inset-0 bg-black/50" onClick={onClose} />\n      <div className="relative bg-white rounded-xl shadow-xl p-6 max-w-md w-full mx-4">\n        <h2 className="text-xl font-semibold mb-4">{title}</h2>\n        {children}\n      </div>\n    </div>\n  );\n}`,
    ],
  },
  {
    id: "table-pattern",
    library: "React + Tailwind",
    topic: "Data Table with Sorting & Pagination",
    keywords: ["table", "sort", "pagination", "data", "columns", "rows", "sortable"],
    category: "ui",
    content: `Sortable table: track sortKey and sortDirection in state, sort data before rendering. Pagination: track currentPage, slice data, calculate totalPages.`,
    examples: [
      `const [sortKey, setSortKey] = React.useState('name');\nconst [sortDir, setSortDir] = React.useState('asc');\nconst [page, setPage] = React.useState(0);\nconst PAGE_SIZE = 10;\n\nconst sorted = [...data].sort((a, b) => {\n  const cmp = String(a[sortKey]).localeCompare(String(b[sortKey]));\n  return sortDir === 'asc' ? cmp : -cmp;\n});\nconst paged = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);\nconst totalPages = Math.ceil(data.length / PAGE_SIZE);`,
    ],
  },
  {
    id: "search-filter-pattern",
    library: "React",
    topic: "Search & Filter Pattern",
    keywords: ["search", "filter", "query", "find", "lookup", "autocomplete"],
    category: "ui",
    content: `Debounced search input filtering a list. Use useMemo for filtered results. Support multiple filter criteria with combined filter functions.`,
    examples: [
      `const [search, setSearch] = React.useState('');\nconst filtered = React.useMemo(() =>\n  items.filter(item =>\n    item.name.toLowerCase().includes(search.toLowerCase()) ||\n    item.description.toLowerCase().includes(search.toLowerCase())\n  ),\n  [items, search]\n);`,
    ],
  },
  {
    id: "drag-drop-pattern",
    library: "React",
    topic: "Drag and Drop",
    keywords: ["drag", "drop", "sortable", "reorder", "kanban", "dnd"],
    category: "ui",
    content: `Use HTML5 drag and drop API: draggable, onDragStart, onDragOver, onDrop. Track draggedItem in state. Reorder array on drop.`,
    examples: [
      `const [dragIdx, setDragIdx] = React.useState(null);\n\nfunction handleDragStart(idx) { setDragIdx(idx); }\nfunction handleDrop(dropIdx) {\n  if (dragIdx === null) return;\n  const newItems = [...items];\n  const [moved] = newItems.splice(dragIdx, 1);\n  newItems.splice(dropIdx, 0, moved);\n  setItems(newItems);\n  setDragIdx(null);\n}`,
    ],
  },
];

class DocumentationRAGService extends BaseService {
  private static instance: DocumentationRAGService | undefined;
  private invertedIndex = new Map<string, Set<string>>();

  private constructor() {
    super("DocumentationRAGService");
  }

  static getInstance(): DocumentationRAGService {
    if (!DocumentationRAGService.instance) {
      DocumentationRAGService.instance = new DocumentationRAGService();
    }
    return DocumentationRAGService.instance;
  }

  destroy(): void {}

  protected async doInitialize(): Promise<void> {
    this.buildIndex();
    this.log("Documentation RAG service initialized", {
      entries: DOC_CORPUS.length,
      indexTerms: this.invertedIndex.size,
    });
  }

  protected async doShutdown(): Promise<void> {
    this.invertedIndex.clear();
  }

  retrieve(query: string, maxResults: number = 5): RAGResult {
    const queryTerms = this.tokenize(query);
    const scores = new Map<string, number>();

    for (const term of queryTerms) {
      const matchingDocs = this.invertedIndex.get(term);
      if (matchingDocs) {
        for (const docId of matchingDocs) {
          scores.set(docId, (scores.get(docId) || 0) + 1);
        }
      }
    }

    for (const entry of DOC_CORPUS) {
      const currentScore = scores.get(entry.id) || 0;
      for (const keyword of entry.keywords) {
        if (query.toLowerCase().includes(keyword)) {
          scores.set(entry.id, currentScore + 3);
        }
      }
    }

    const sorted = [...scores.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, maxResults);

    const entries = sorted
      .map(([id]) => DOC_CORPUS.find(e => e.id === id))
      .filter((e): e is DocEntry => !!e);

    const promptAddition = this.formatForPrompt(entries);
    const tokensEstimate = Math.ceil(promptAddition.length / 4);

    return { entries, promptAddition, tokensEstimate };
  }

  getAll(): DocEntry[] {
    return DOC_CORPUS;
  }

  getByLibrary(library: string): DocEntry[] {
    return DOC_CORPUS.filter(e => e.library.toLowerCase() === library.toLowerCase());
  }

  getByCategory(category: string): DocEntry[] {
    return DOC_CORPUS.filter(e => e.category === category);
  }

  getStats() {
    const byLibrary: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
    for (const entry of DOC_CORPUS) {
      byLibrary[entry.library] = (byLibrary[entry.library] || 0) + 1;
      byCategory[entry.category] = (byCategory[entry.category] || 0) + 1;
    }
    return {
      totalEntries: DOC_CORPUS.length,
      indexTerms: this.invertedIndex.size,
      byLibrary,
      byCategory,
    };
  }

  private buildIndex(): void {
    for (const entry of DOC_CORPUS) {
      const allText = [
        entry.topic,
        entry.content,
        ...entry.keywords,
        ...entry.examples,
      ].join(" ");

      const terms = this.tokenize(allText);
      for (const term of terms) {
        if (!this.invertedIndex.has(term)) {
          this.invertedIndex.set(term, new Set());
        }
        this.invertedIndex.get(term)!.add(entry.id);
      }
    }
  }

  private tokenize(text: string): string[] {
    return text.toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(t => t.length > 2);
  }

  private formatForPrompt(entries: DocEntry[]): string {
    if (entries.length === 0) return "";

    const sections = entries.map(entry => {
      const exampleStr = entry.examples.length > 0
        ? `\nExample:\n\`\`\`jsx\n${entry.examples[0]}\n\`\`\``
        : "";

      return `### ${entry.library}: ${entry.topic}\n${entry.content}${exampleStr}`;
    });

    return `\n---\nRELEVANT DOCUMENTATION (use these patterns):\n${sections.join("\n\n")}\n---\n`;
  }
}

export const documentationRAGService = lazyService(() => DocumentationRAGService.getInstance());
export type { DocEntry, RAGResult };
