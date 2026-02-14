import { BaseService } from "../lib/base-service";

export interface CodeSnippet {
  id: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  code: string;
  complexity: "simple" | "moderate" | "complex";
}

interface TFIDFIndex {
  vocabulary: Set<string>;
  idf: Map<string, number>;
  snippetVectors: Map<string, Map<string, number>>;
}

const CODE_SNIPPETS: Omit<CodeSnippet, "id">[] = [
  // ─── STATE MANAGEMENT ───
  {
    title: "Form Inputs with Validation",
    description: "useState for form inputs with field-level validation and error display",
    category: "state-management",
    tags: ["useState", "form", "validation", "input", "error", "state"],
    complexity: "simple",
    code: `function App() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const validate = () => {
    const e = {};
    if (!/\\S+@\\S+\\.\\S+/.test(form.email)) e.email = "Invalid email";
    if (form.password.length < 6) e.password = "Min 6 characters";
    return e;
  };

  const handleSubmit = (ev) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length === 0) setSubmitted(true);
  };

  if (submitted) return <div className="p-8 text-center text-green-600 text-xl font-semibold">Success!</div>;

  return (
    <form onSubmit={handleSubmit} className="max-w-md mx-auto p-6 space-y-4">
      <h2 className="text-2xl font-bold">Sign Up</h2>
      <div>
        <input className="w-full border rounded px-3 py-2" placeholder="Email"
          value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
        {errors.email && <p className="text-red-500 text-sm mt-1">{errors.email}</p>}
      </div>
      <div>
        <input className="w-full border rounded px-3 py-2" type="password" placeholder="Password"
          value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} />
        {errors.password && <p className="text-red-500 text-sm mt-1">{errors.password}</p>}
      </div>
      <button type="submit" className="w-full bg-blue-600 text-white py-2 rounded font-medium">Submit</button>
    </form>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Shopping Cart with useReducer",
    description: "useReducer for complex shopping cart state with add, remove, and quantity updates",
    category: "state-management",
    tags: ["useReducer", "cart", "shopping", "complex", "state", "quantity"],
    complexity: "moderate",
    code: `function cartReducer(state, action) {
  switch (action.type) {
    case "ADD": {
      const exists = state.find(i => i.id === action.item.id);
      if (exists) return state.map(i => i.id === action.item.id ? { ...i, qty: i.qty + 1 } : i);
      return [...state, { ...action.item, qty: 1 }];
    }
    case "REMOVE": return state.filter(i => i.id !== action.id);
    case "UPDATE_QTY": return state.map(i => i.id === action.id ? { ...i, qty: Math.max(1, action.qty) } : i);
    default: return state;
  }
}

function App() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const products = [
    { id: 1, name: "Widget", price: 9.99 },
    { id: 2, name: "Gadget", price: 24.99 },
    { id: 3, name: "Doohickey", price: 14.99 },
  ];
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Products</h2>
      <div className="grid gap-3 mb-6">
        {products.map(p => (
          <div key={p.id} className="flex items-center justify-between border rounded p-3">
            <span>{p.name} - \${p.price}</span>
            <button onClick={() => dispatch({ type: "ADD", item: p })}
              className="bg-blue-600 text-white px-3 py-1 rounded text-sm">Add</button>
          </div>
        ))}
      </div>
      <h2 className="text-2xl font-bold mb-3">Cart ({cart.length})</h2>
      {cart.map(i => (
        <div key={i.id} className="flex items-center justify-between border rounded p-3 mb-2">
          <span>{i.name}</span>
          <div className="flex items-center gap-2">
            <input type="number" value={i.qty} min={1}
              onChange={e => dispatch({ type: "UPDATE_QTY", id: i.id, qty: +e.target.value })}
              className="w-16 border rounded px-2 py-1" />
            <button onClick={() => dispatch({ type: "REMOVE", id: i.id })}
              className="text-red-500 text-sm">Remove</button>
          </div>
        </div>
      ))}
      <p className="text-right text-lg font-bold mt-4">Total: \${total.toFixed(2)}</p>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "localStorage Persistence Hook",
    description: "Custom hook for persisting state to localStorage with JSON serialization",
    category: "state-management",
    tags: ["localStorage", "persistence", "custom-hook", "storage", "state"],
    complexity: "simple",
    code: `function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(key);
      return stored ? JSON.parse(stored) : initialValue;
    } catch { return initialValue; }
  });

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue];
}

function App() {
  const [name, setName] = useLocalStorage("user-name", "");
  const [theme, setTheme] = useLocalStorage("theme", "light");

  return (
    <div className={"min-h-screen p-8 " + (theme === "dark" ? "bg-gray-900 text-white" : "bg-white text-gray-900")}>
      <h2 className="text-2xl font-bold mb-4">Persistent Settings</h2>
      <div className="space-y-4 max-w-md">
        <div>
          <label className="block text-sm font-medium mb-1">Your Name</label>
          <input className="w-full border rounded px-3 py-2" value={name}
            onChange={e => setName(e.target.value)} placeholder="Enter name..." />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Theme</label>
          <select className="w-full border rounded px-3 py-2" value={theme}
            onChange={e => setTheme(e.target.value)}>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>
        <p className="text-sm text-gray-500">Values persist across page reloads.</p>
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Debounced Search Input",
    description: "Search input with debounced state updates using useState and useEffect",
    category: "state-management",
    tags: ["debounce", "search", "useState", "useEffect", "filter", "input"],
    complexity: "simple",
    code: `function App() {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const items = ["React", "Vue", "Angular", "Svelte", "Next.js", "Nuxt", "Remix", "Astro", "Solid", "Preact"];

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(t);
  }, [query]);

  const filtered = items.filter(i => i.toLowerCase().includes(debouncedQuery.toLowerCase()));

  return (
    <div className="max-w-md mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Search Frameworks</h2>
      <input className="w-full border rounded px-3 py-2 mb-4" placeholder="Type to search..."
        value={query} onChange={e => setQuery(e.target.value)} />
      <p className="text-sm text-gray-500 mb-2">{filtered.length} results</p>
      <ul className="space-y-1">
        {filtered.map(item => (
          <li key={item} className="px-3 py-2 bg-gray-50 rounded">{item}</li>
        ))}
      </ul>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Undo/Redo State Pattern",
    description: "Undo and redo functionality using state history stack",
    category: "state-management",
    tags: ["undo", "redo", "history", "state", "pattern", "stack"],
    complexity: "moderate",
    code: `function useUndoRedo(initial) {
  const [history, setHistory] = useState([initial]);
  const [index, setIndex] = useState(0);

  const current = history[index];
  const canUndo = index > 0;
  const canRedo = index < history.length - 1;

  const set = (val) => {
    const next = typeof val === "function" ? val(current) : val;
    const newHistory = history.slice(0, index + 1);
    newHistory.push(next);
    setHistory(newHistory);
    setIndex(newHistory.length - 1);
  };

  const undo = () => { if (canUndo) setIndex(i => i - 1); };
  const redo = () => { if (canRedo) setIndex(i => i + 1); };

  return { current, set, undo, redo, canUndo, canRedo };
}

function App() {
  const { current: items, set: setItems, undo, redo, canUndo, canRedo } = useUndoRedo([]);
  const [input, setInput] = useState("");

  const addItem = () => {
    if (!input.trim()) return;
    setItems(prev => [...prev, input.trim()]);
    setInput("");
  };

  const removeItem = (i) => setItems(prev => prev.filter((_, idx) => idx !== i));

  return (
    <div className="max-w-md mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Undo/Redo List</h2>
      <div className="flex gap-2 mb-4">
        <button onClick={undo} disabled={!canUndo}
          className="px-3 py-1 border rounded disabled:opacity-30">Undo</button>
        <button onClick={redo} disabled={!canRedo}
          className="px-3 py-1 border rounded disabled:opacity-30">Redo</button>
      </div>
      <div className="flex gap-2 mb-4">
        <input className="flex-1 border rounded px-3 py-2" value={input}
          onChange={e => setInput(e.target.value)} placeholder="Add item..." />
        <button onClick={addItem} className="bg-blue-600 text-white px-4 py-2 rounded">Add</button>
      </div>
      <ul className="space-y-1">
        {items.map((item, i) => (
          <li key={i} className="flex justify-between items-center px-3 py-2 bg-gray-50 rounded">
            <span>{item}</span>
            <button onClick={() => removeItem(i)} className="text-red-500 text-sm">Remove</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },

  // ─── DATA FETCHING & DISPLAY ───
  {
    title: "Fetch with Loading/Error States",
    description: "Fetch API data with loading spinner, error handling, and data display",
    category: "data-fetching",
    tags: ["fetch", "loading", "error", "api", "data", "useEffect", "async"],
    complexity: "simple",
    code: `function App() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch("https://jsonplaceholder.typicode.com/posts?_limit=10")
      .then(r => { if (!r.ok) throw new Error("Failed"); return r.json(); })
      .then(d => { setData(d); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, []);

  if (loading) return <div className="flex justify-center items-center h-screen"><div className="animate-spin h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full"></div></div>;
  if (error) return <div className="p-8 text-center text-red-500">Error: {error}</div>;

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Posts</h2>
      <div className="space-y-3">
        {data.map(post => (
          <div key={post.id} className="border rounded p-4">
            <h3 className="font-semibold">{post.title}</h3>
            <p className="text-gray-600 text-sm mt-1">{post.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Paginated List with Load More",
    description: "Paginated data display with a Load More button for progressive loading",
    category: "data-fetching",
    tags: ["pagination", "load-more", "list", "data", "fetch", "page"],
    complexity: "moderate",
    code: `function App() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const perPage = 5;

  const loadMore = useCallback(() => {
    setLoading(true);
    setTimeout(() => {
      const newItems = Array.from({ length: perPage }, (_, i) => ({
        id: (page - 1) * perPage + i + 1,
        title: "Item " + ((page - 1) * perPage + i + 1),
        desc: "Description for item " + ((page - 1) * perPage + i + 1),
      }));
      setItems(prev => [...prev, ...newItems]);
      setPage(p => p + 1);
      setHasMore(page < 5);
      setLoading(false);
    }, 500);
  }, [page]);

  useEffect(() => { loadMore(); }, []);

  return (
    <div className="max-w-lg mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Paginated List</h2>
      <div className="space-y-2">
        {items.map(item => (
          <div key={item.id} className="border rounded p-3">
            <span className="font-medium">{item.title}</span>
            <span className="text-gray-500 text-sm ml-2">{item.desc}</span>
          </div>
        ))}
      </div>
      {hasMore && (
        <button onClick={loadMore} disabled={loading}
          className="mt-4 w-full py-2 bg-blue-600 text-white rounded disabled:opacity-50">
          {loading ? "Loading..." : "Load More"}
        </button>
      )}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Infinite Scroll Pattern",
    description: "Infinite scroll loading using IntersectionObserver and useRef",
    category: "data-fetching",
    tags: ["infinite-scroll", "intersection-observer", "scroll", "lazy-load", "useRef"],
    complexity: "moderate",
    code: `function App() {
  const [items, setItems] = useState(() => Array.from({ length: 20 }, (_, i) => ({ id: i + 1, text: "Item " + (i + 1) })));
  const [loading, setLoading] = useState(false);
  const sentinelRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && !loading) {
        setLoading(true);
        setTimeout(() => {
          setItems(prev => {
            const start = prev.length;
            const next = Array.from({ length: 10 }, (_, i) => ({ id: start + i + 1, text: "Item " + (start + i + 1) }));
            return [...prev, ...next];
          });
          setLoading(false);
        }, 600);
      }
    }, { threshold: 0.1 });

    if (sentinelRef.current) observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [loading]);

  return (
    <div className="max-w-lg mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Infinite Scroll</h2>
      <div className="space-y-2">
        {items.map(item => (
          <div key={item.id} className="border rounded p-3 text-sm">{item.text}</div>
        ))}
      </div>
      <div ref={sentinelRef} className="py-4 text-center text-gray-400">
        {loading ? "Loading more..." : "Scroll for more"}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Real-time Polling",
    description: "Periodic data polling using useEffect with setInterval for live updates",
    category: "data-fetching",
    tags: ["polling", "real-time", "setInterval", "useEffect", "live", "refresh"],
    complexity: "simple",
    code: `function App() {
  const [time, setTime] = useState(new Date());
  const [count, setCount] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setTime(new Date());
      setCount(c => c + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [paused]);

  return (
    <div className="max-w-md mx-auto p-6 text-center">
      <h2 className="text-2xl font-bold mb-4">Live Clock</h2>
      <div className="text-5xl font-mono mb-4">{time.toLocaleTimeString()}</div>
      <p className="text-gray-500 mb-4">Updates: {count}</p>
      <button onClick={() => setPaused(p => !p)}
        className={"px-4 py-2 rounded text-white " + (paused ? "bg-green-600" : "bg-red-500")}>
        {paused ? "Resume" : "Pause"}
      </button>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Optimistic UI Update",
    description: "Optimistic update pattern with rollback on failure for instant UI feedback",
    category: "data-fetching",
    tags: ["optimistic", "update", "rollback", "instant", "ui", "toggle"],
    complexity: "moderate",
    code: `function App() {
  const [todos, setTodos] = useState([
    { id: 1, text: "Learn React", done: false },
    { id: 2, text: "Build an app", done: false },
    { id: 3, text: "Deploy", done: false },
  ]);
  const [saving, setSaving] = useState(null);

  const toggleTodo = async (id) => {
    const prev = [...todos];
    setTodos(t => t.map(i => i.id === id ? { ...i, done: !i.done } : i));
    setSaving(id);
    try {
      await new Promise((res, rej) => setTimeout(() => Math.random() > 0.3 ? res() : rej(), 800));
      setSaving(null);
    } catch {
      setTodos(prev);
      setSaving(null);
      alert("Failed to save. Reverted.");
    }
  };

  return (
    <div className="max-w-md mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Optimistic Todos</h2>
      <div className="space-y-2">
        {todos.map(t => (
          <div key={t.id} onClick={() => toggleTodo(t.id)}
            className={"flex items-center gap-3 border rounded p-3 cursor-pointer " + (t.done ? "bg-green-50" : "")}>
            <span className={"w-5 h-5 rounded border flex items-center justify-center " + (t.done ? "bg-green-500 text-white border-green-500" : "border-gray-300")}>
              {t.done && "\\u2713"}
            </span>
            <span className={t.done ? "line-through text-gray-400" : ""}>{t.text}</span>
            {saving === t.id && <span className="ml-auto text-xs text-gray-400">Saving...</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },

  // ─── FORMS ───
  {
    title: "Multi-step Wizard Form",
    description: "Multi-step form wizard with progress indicator and step navigation",
    category: "form",
    tags: ["wizard", "multi-step", "form", "progress", "steps", "navigation"],
    complexity: "moderate",
    code: `function App() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ name: "", email: "", plan: "basic", agree: false });
  const steps = ["Info", "Plan", "Confirm"];

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const content = [
    <div className="space-y-3" key="s0">
      <input className="w-full border rounded px-3 py-2" placeholder="Name" value={form.name} onChange={e => set("name", e.target.value)} />
      <input className="w-full border rounded px-3 py-2" placeholder="Email" value={form.email} onChange={e => set("email", e.target.value)} />
    </div>,
    <div className="space-y-3" key="s1">
      {["basic", "pro", "enterprise"].map(p => (
        <label key={p} className={"flex items-center gap-2 border rounded p-3 cursor-pointer " + (form.plan === p ? "border-blue-500 bg-blue-50" : "")}>
          <input type="radio" name="plan" value={p} checked={form.plan === p} onChange={() => set("plan", p)} />
          <span className="capitalize font-medium">{p}</span>
        </label>
      ))}
    </div>,
    <div key="s2" className="space-y-2 text-sm">
      <p><strong>Name:</strong> {form.name || "—"}</p>
      <p><strong>Email:</strong> {form.email || "—"}</p>
      <p><strong>Plan:</strong> {form.plan}</p>
      <label className="flex items-center gap-2 mt-3">
        <input type="checkbox" checked={form.agree} onChange={e => set("agree", e.target.checked)} />
        <span>I agree to the terms</span>
      </label>
    </div>,
  ];

  return (
    <div className="max-w-md mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Sign Up</h2>
      <div className="flex gap-1 mb-6">
        {steps.map((s, i) => (
          <div key={s} className={"flex-1 h-2 rounded " + (i <= step ? "bg-blue-500" : "bg-gray-200")} />
        ))}
      </div>
      <p className="text-sm text-gray-500 mb-4">Step {step + 1}: {steps[step]}</p>
      {content[step]}
      <div className="flex justify-between mt-6">
        <button onClick={() => setStep(s => s - 1)} disabled={step === 0}
          className="px-4 py-2 border rounded disabled:opacity-30">Back</button>
        {step < 2 ? (
          <button onClick={() => setStep(s => s + 1)} className="px-4 py-2 bg-blue-600 text-white rounded">Next</button>
        ) : (
          <button disabled={!form.agree} className="px-4 py-2 bg-green-600 text-white rounded disabled:opacity-50">Submit</button>
        )}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Dynamic Form Field Builder",
    description: "Dynamic form where users can add and remove fields at runtime",
    category: "form",
    tags: ["dynamic", "form", "fields", "add", "remove", "builder"],
    complexity: "moderate",
    code: `function App() {
  const [fields, setFields] = useState([{ id: 1, label: "", type: "text", value: "" }]);
  let nextId = useRef(2);

  const addField = () => {
    setFields(f => [...f, { id: nextId.current++, label: "", type: "text", value: "" }]);
  };

  const removeField = (id) => setFields(f => f.filter(x => x.id !== id));

  const updateField = (id, key, val) => {
    setFields(f => f.map(x => x.id === id ? { ...x, [key]: val } : x));
  };

  return (
    <div className="max-w-lg mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Form Builder</h2>
      <div className="space-y-3">
        {fields.map(f => (
          <div key={f.id} className="border rounded p-3 space-y-2">
            <div className="flex gap-2">
              <input className="flex-1 border rounded px-2 py-1 text-sm" placeholder="Label"
                value={f.label} onChange={e => updateField(f.id, "label", e.target.value)} />
              <select className="border rounded px-2 py-1 text-sm" value={f.type}
                onChange={e => updateField(f.id, "type", e.target.value)}>
                <option value="text">Text</option>
                <option value="number">Number</option>
                <option value="email">Email</option>
              </select>
              <button onClick={() => removeField(f.id)} className="text-red-500 text-sm px-2">X</button>
            </div>
            <input className="w-full border rounded px-2 py-1 text-sm" type={f.type}
              placeholder={f.label || "Value"} value={f.value}
              onChange={e => updateField(f.id, "value", e.target.value)} />
          </div>
        ))}
      </div>
      <button onClick={addField} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded text-sm">Add Field</button>
      <pre className="mt-4 bg-gray-100 rounded p-3 text-xs overflow-auto">
        {JSON.stringify(fields.map(f => ({ label: f.label, type: f.type, value: f.value })), null, 2)}
      </pre>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "File Upload with Preview",
    description: "File upload input with image preview using FileReader",
    category: "form",
    tags: ["file", "upload", "preview", "image", "FileReader", "input"],
    complexity: "simple",
    code: `function App() {
  const [preview, setPreview] = useState(null);
  const [fileName, setFileName] = useState("");

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => setPreview(ev.target.result);
    reader.readAsDataURL(file);
  };

  return (
    <div className="max-w-md mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Upload Image</h2>
      <label className="block border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:border-blue-400">
        <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        <p className="text-gray-500">Click to select an image</p>
      </label>
      {preview && (
        <div className="mt-4">
          <p className="text-sm text-gray-500 mb-2">{fileName}</p>
          <img src={preview} alt="Preview" className="w-full rounded border" style={{ maxHeight: 300, objectFit: "contain" }} />
          <button onClick={() => { setPreview(null); setFileName(""); }}
            className="mt-2 text-red-500 text-sm">Remove</button>
        </div>
      )}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Inline Editable Fields",
    description: "Click-to-edit inline text fields with save and cancel",
    category: "form",
    tags: ["inline", "edit", "editable", "click", "save", "cancel"],
    complexity: "simple",
    code: `function EditableField({ label, value, onSave }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const save = () => { onSave(draft); setEditing(false); };
  const cancel = () => { setDraft(value); setEditing(false); };

  if (editing) return (
    <div className="flex items-center gap-2">
      <input className="flex-1 border rounded px-2 py-1 text-sm" value={draft}
        onChange={e => setDraft(e.target.value)} autoFocus onKeyDown={e => e.key === "Enter" && save()} />
      <button onClick={save} className="text-green-600 text-sm font-medium">Save</button>
      <button onClick={cancel} className="text-gray-400 text-sm">Cancel</button>
    </div>
  );

  return (
    <div className="flex items-center gap-2 group cursor-pointer" onClick={() => setEditing(true)}>
      <span className="text-sm">{value || <span className="text-gray-300 italic">Click to edit</span>}</span>
      <span className="text-gray-300 text-xs invisible group-hover:visible">Edit</span>
    </div>
  );
}

function App() {
  const [profile, setProfile] = useState({ name: "Jane Doe", role: "Developer", bio: "Loves React" });
  const update = (k, v) => setProfile(p => ({ ...p, [k]: v }));

  return (
    <div className="max-w-md mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Profile</h2>
      <div className="space-y-3">
        {Object.entries(profile).map(([k, v]) => (
          <div key={k}>
            <label className="text-xs font-medium text-gray-500 uppercase">{k}</label>
            <EditableField value={v} onSave={val => update(k, val)} />
          </div>
        ))}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Auto-save Form with Debounce",
    description: "Form that automatically saves after user stops typing with debounce",
    category: "form",
    tags: ["auto-save", "debounce", "form", "save", "automatic", "typing"],
    complexity: "simple",
    code: `function App() {
  const [form, setForm] = useState({ title: "", content: "" });
  const [status, setStatus] = useState("idle");
  const timerRef = useRef(null);

  const handleChange = (key, value) => {
    setForm(p => ({ ...p, [key]: value }));
    setStatus("unsaved");
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setStatus("saving");
      setTimeout(() => setStatus("saved"), 600);
    }, 1000);
  };

  const statusColors = { idle: "text-gray-400", unsaved: "text-yellow-500", saving: "text-blue-500", saved: "text-green-500" };
  const statusText = { idle: "No changes", unsaved: "Unsaved changes", saving: "Saving...", saved: "Saved" };

  return (
    <div className="max-w-lg mx-auto p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold">Auto-save Note</h2>
        <span className={"text-sm font-medium " + statusColors[status]}>{statusText[status]}</span>
      </div>
      <div className="space-y-3">
        <input className="w-full border rounded px-3 py-2" placeholder="Title"
          value={form.title} onChange={e => handleChange("title", e.target.value)} />
        <textarea className="w-full border rounded px-3 py-2 min-h-[150px]" placeholder="Write something..."
          value={form.content} onChange={e => handleChange("content", e.target.value)} />
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },

  // ─── LAYOUT PATTERNS ───
  {
    title: "Responsive Grid with Breakpoints",
    description: "Responsive CSS grid layout that adapts from 1 to 3 columns",
    category: "layout",
    tags: ["responsive", "grid", "breakpoints", "columns", "layout", "adaptive"],
    complexity: "simple",
    code: `function App() {
  const items = Array.from({ length: 9 }, (_, i) => ({ id: i + 1, title: "Card " + (i + 1) }));

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">Responsive Grid</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map(item => (
          <div key={item.id} className="border rounded-lg p-6 bg-white">
            <div className="w-full h-32 bg-gray-100 rounded mb-3" />
            <h3 className="font-semibold">{item.title}</h3>
            <p className="text-gray-500 text-sm mt-1">Responsive card content</p>
          </div>
        ))}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Sticky Header with Scrollable Content",
    description: "Fixed sticky header with independently scrollable main content area",
    category: "layout",
    tags: ["sticky", "header", "scroll", "fixed", "layout", "content"],
    complexity: "simple",
    code: `function App() {
  const items = Array.from({ length: 30 }, (_, i) => "Item " + (i + 1));

  return (
    <div className="h-screen flex flex-col">
      <header className="sticky top-0 z-10 bg-white border-b px-6 py-3 flex items-center justify-between">
        <h1 className="text-xl font-bold">My App</h1>
        <nav className="flex gap-4 text-sm">
          <a href="#" className="text-blue-600">Home</a>
          <a href="#" className="text-gray-600">About</a>
          <a href="#" className="text-gray-600">Contact</a>
        </nav>
      </header>
      <main className="flex-1 overflow-auto p-6">
        <h2 className="text-2xl font-bold mb-4">Content</h2>
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="border rounded p-3 text-sm">{item}</div>
          ))}
        </div>
      </main>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Masonry Grid Layout",
    description: "Pinterest-style masonry grid using CSS columns",
    category: "layout",
    tags: ["masonry", "pinterest", "grid", "columns", "layout", "gallery"],
    complexity: "moderate",
    code: `function App() {
  const items = Array.from({ length: 12 }, (_, i) => ({
    id: i + 1,
    height: 100 + Math.floor(Math.random() * 150),
    color: ["#fef3c7", "#dbeafe", "#fce7f3", "#d1fae5", "#ede9fe", "#fee2e2"][i % 6],
  }));

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold mb-4">Masonry Layout</h2>
      <div style={{ columnCount: 3, columnGap: "1rem" }}>
        {items.map(item => (
          <div key={item.id} className="mb-4 rounded-lg overflow-hidden border break-inside-avoid"
            style={{ height: item.height, backgroundColor: item.color }}>
            <div className="p-3">
              <p className="font-medium text-sm">Card {item.id}</p>
              <p className="text-xs text-gray-500">{item.height}px tall</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Split Pane with Drag Resize",
    description: "Resizable split pane layout with draggable divider",
    category: "layout",
    tags: ["split", "pane", "resize", "drag", "divider", "layout", "panel"],
    complexity: "moderate",
    code: `function App() {
  const [leftWidth, setLeftWidth] = useState(50);
  const dragging = useRef(false);
  const containerRef = useRef(null);

  const onMouseDown = () => { dragging.current = true; };

  useEffect(() => {
    const onMouseMove = (e) => {
      if (!dragging.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setLeftWidth(Math.max(20, Math.min(80, pct)));
    };
    const onMouseUp = () => { dragging.current = false; };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => { window.removeEventListener("mousemove", onMouseMove); window.removeEventListener("mouseup", onMouseUp); };
  }, []);

  return (
    <div ref={containerRef} className="flex h-screen select-none">
      <div style={{ width: leftWidth + "%" }} className="bg-gray-50 p-4 overflow-auto">
        <h3 className="font-bold mb-2">Left Panel</h3>
        <p className="text-sm text-gray-500">Drag the divider to resize</p>
      </div>
      <div onMouseDown={onMouseDown}
        className="w-1 bg-gray-300 cursor-col-resize hover:bg-blue-400 transition-colors flex-shrink-0" />
      <div className="flex-1 p-4 overflow-auto">
        <h3 className="font-bold mb-2">Right Panel</h3>
        <p className="text-sm text-gray-500">Width: {(100 - leftWidth).toFixed(0)}%</p>
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Tabs with Animated Content",
    description: "Tab navigation with smooth content transitions",
    category: "layout",
    tags: ["tabs", "navigation", "animated", "transition", "content", "switch"],
    complexity: "simple",
    code: `function App() {
  const [active, setActive] = useState(0);
  const tabs = [
    { label: "Overview", content: "This is the overview section with general information about the product." },
    { label: "Features", content: "Key features include real-time sync, offline support, and team collaboration." },
    { label: "Pricing", content: "Plans start at $9/mo for individuals and $29/mo for teams." },
  ];

  return (
    <div className="max-w-xl mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Product Info</h2>
      <div className="flex border-b">
        {tabs.map((tab, i) => (
          <button key={i} onClick={() => setActive(i)}
            className={"px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors " +
              (active === i ? "border-blue-500 text-blue-600" : "border-transparent text-gray-500")}>
            {tab.label}
          </button>
        ))}
      </div>
      <div key={active} className="p-4 animate-fadeIn">
        <p className="text-gray-700">{tabs[active].content}</p>
      </div>
      <style>{".animate-fadeIn { animation: fadeIn 0.3s ease-in; } @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }"}</style>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },

  // ─── CRUD OPERATIONS ───
  {
    title: "CRUD Table with Modal Editing",
    description: "Full CRUD data table with add/edit modal and delete confirmation",
    category: "crud",
    tags: ["crud", "table", "modal", "edit", "delete", "add", "data"],
    complexity: "complex",
    code: `function App() {
  const [items, setItems] = useState([
    { id: 1, name: "Alice", email: "alice@test.com", role: "Admin" },
    { id: 2, name: "Bob", email: "bob@test.com", role: "User" },
  ]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", email: "", role: "User" });
  const [showModal, setShowModal] = useState(false);

  const openAdd = () => { setForm({ name: "", email: "", role: "User" }); setEditing(null); setShowModal(true); };
  const openEdit = (item) => { setForm({ name: item.name, email: item.email, role: item.role }); setEditing(item.id); setShowModal(true); };

  const save = () => {
    if (editing) setItems(prev => prev.map(i => i.id === editing ? { ...i, ...form } : i));
    else setItems(prev => [...prev, { id: Date.now(), ...form }]);
    setShowModal(false);
  };

  const remove = (id) => setItems(prev => prev.filter(i => i.id !== id));

  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold">Users</h2>
        <button onClick={openAdd} className="bg-blue-600 text-white px-4 py-2 rounded text-sm">Add User</button>
      </div>
      <table className="w-full border-collapse text-sm">
        <thead><tr className="border-b bg-gray-50">
          <th className="text-left p-3">Name</th><th className="text-left p-3">Email</th>
          <th className="text-left p-3">Role</th><th className="p-3 w-24">Actions</th>
        </tr></thead>
        <tbody>
          {items.map(i => (
            <tr key={i.id} className="border-b">
              <td className="p-3">{i.name}</td><td className="p-3">{i.email}</td><td className="p-3">{i.role}</td>
              <td className="p-3 flex gap-2">
                <button onClick={() => openEdit(i)} className="text-blue-600 text-xs">Edit</button>
                <button onClick={() => remove(i.id)} className="text-red-500 text-xs">Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96 space-y-3">
            <h3 className="font-bold text-lg">{editing ? "Edit" : "Add"} User</h3>
            <input className="w-full border rounded px-3 py-2 text-sm" placeholder="Name" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
            <input className="w-full border rounded px-3 py-2 text-sm" placeholder="Email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
            <select className="w-full border rounded px-3 py-2 text-sm" value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}>
              <option>Admin</option><option>User</option><option>Viewer</option>
            </select>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 border rounded text-sm">Cancel</button>
              <button onClick={save} className="px-4 py-2 bg-blue-600 text-white rounded text-sm">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Kanban Board",
    description: "Kanban board with columns and drag-and-drop state management",
    category: "crud",
    tags: ["kanban", "board", "columns", "drag", "drop", "tasks", "project"],
    complexity: "complex",
    code: `function App() {
  const [columns, setColumns] = useState({
    todo: { title: "To Do", items: [{ id: 1, text: "Design mockups" }, { id: 2, text: "Write specs" }] },
    progress: { title: "In Progress", items: [{ id: 3, text: "Build UI" }] },
    done: { title: "Done", items: [{ id: 4, text: "Setup repo" }] },
  });
  const [dragging, setDragging] = useState(null);

  const moveItem = (itemId, fromCol, toCol) => {
    if (fromCol === toCol) return;
    setColumns(prev => {
      const item = prev[fromCol].items.find(i => i.id === itemId);
      if (!item) return prev;
      return {
        ...prev,
        [fromCol]: { ...prev[fromCol], items: prev[fromCol].items.filter(i => i.id !== itemId) },
        [toCol]: { ...prev[toCol], items: [...prev[toCol].items, item] },
      };
    });
  };

  const addTask = (col) => {
    const text = prompt("Task name:");
    if (!text) return;
    setColumns(prev => ({
      ...prev,
      [col]: { ...prev[col], items: [...prev[col].items, { id: Date.now(), text }] },
    }));
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">Kanban Board</h2>
      <div className="flex gap-4">
        {Object.entries(columns).map(([key, col]) => (
          <div key={key} className="flex-1 bg-gray-100 rounded-lg p-3 min-h-[300px]"
            onDragOver={e => e.preventDefault()}
            onDrop={() => { if (dragging) moveItem(dragging.id, dragging.col, key); setDragging(null); }}>
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold text-sm">{col.title} ({col.items.length})</h3>
              <button onClick={() => addTask(key)} className="text-blue-600 text-lg leading-none">+</button>
            </div>
            {col.items.map(item => (
              <div key={item.id} draggable
                onDragStart={() => setDragging({ id: item.id, col: key })}
                className="bg-white border rounded p-2 mb-2 text-sm cursor-grab active:cursor-grabbing shadow-sm">
                {item.text}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Sortable Filterable Data Table",
    description: "Data table with column sorting and text filtering",
    category: "crud",
    tags: ["table", "sort", "filter", "data", "columns", "sortable", "filterable"],
    complexity: "moderate",
    code: `function App() {
  const data = [
    { id: 1, name: "Alice", age: 28, city: "NYC" },
    { id: 2, name: "Bob", age: 34, city: "LA" },
    { id: 3, name: "Carol", age: 22, city: "Chicago" },
    { id: 4, name: "Dave", age: 41, city: "NYC" },
    { id: 5, name: "Eve", age: 30, city: "Boston" },
  ];
  const [sortKey, setSortKey] = useState("name");
  const [sortAsc, setSortAsc] = useState(true);
  const [filter, setFilter] = useState("");

  const filtered = data
    .filter(r => Object.values(r).some(v => String(v).toLowerCase().includes(filter.toLowerCase())))
    .sort((a, b) => {
      const av = a[sortKey], bv = b[sortKey];
      const cmp = typeof av === "number" ? av - bv : String(av).localeCompare(String(bv));
      return sortAsc ? cmp : -cmp;
    });

  const toggleSort = (key) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else { setSortKey(key); setSortAsc(true); }
  };

  const cols = ["name", "age", "city"];

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Data Table</h2>
      <input className="w-full border rounded px-3 py-2 mb-4 text-sm" placeholder="Filter..."
        value={filter} onChange={e => setFilter(e.target.value)} />
      <table className="w-full border-collapse text-sm">
        <thead><tr className="border-b bg-gray-50">
          {cols.map(c => (
            <th key={c} onClick={() => toggleSort(c)}
              className="text-left p-3 cursor-pointer capitalize select-none">
              {c} {sortKey === c ? (sortAsc ? "\\u2191" : "\\u2193") : ""}
            </th>
          ))}
        </tr></thead>
        <tbody>
          {filtered.map(r => (
            <tr key={r.id} className="border-b hover:bg-gray-50">
              <td className="p-3">{r.name}</td><td className="p-3">{r.age}</td><td className="p-3">{r.city}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-gray-400 mt-2">{filtered.length} of {data.length} rows</p>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Tree View with Expand/Collapse",
    description: "Recursive tree view component with expand and collapse toggles",
    category: "crud",
    tags: ["tree", "view", "expand", "collapse", "recursive", "hierarchy", "nested"],
    complexity: "moderate",
    code: `function TreeNode({ node, level = 0 }) {
  const [open, setOpen] = useState(level < 1);
  const hasChildren = node.children && node.children.length > 0;

  return (
    <div style={{ paddingLeft: level * 20 }}>
      <div className="flex items-center gap-1 py-1 cursor-pointer hover:bg-gray-50 rounded px-2"
        onClick={() => hasChildren && setOpen(!open)}>
        <span className="w-4 text-xs text-gray-400">{hasChildren ? (open ? "\\u25BC" : "\\u25B6") : ""}</span>
        <span className="text-sm">{node.name}</span>
      </div>
      {open && hasChildren && node.children.map(child => (
        <TreeNode key={child.id} node={child} level={level + 1} />
      ))}
    </div>
  );
}

function App() {
  const tree = [
    { id: 1, name: "src", children: [
      { id: 2, name: "components", children: [
        { id: 3, name: "Header.tsx", children: [] },
        { id: 4, name: "Footer.tsx", children: [] },
      ]},
      { id: 5, name: "pages", children: [
        { id: 6, name: "Home.tsx", children: [] },
        { id: 7, name: "About.tsx", children: [] },
      ]},
      { id: 8, name: "App.tsx", children: [] },
    ]},
    { id: 9, name: "package.json", children: [] },
  ];

  return (
    <div className="max-w-md mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">File Tree</h2>
      <div className="border rounded p-2">
        {tree.map(node => <TreeNode key={node.id} node={node} />)}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Todo List with Categories",
    description: "Todo list with category filters and status toggles",
    category: "crud",
    tags: ["todo", "list", "categories", "filter", "toggle", "tasks"],
    complexity: "moderate",
    code: `function App() {
  const [todos, setTodos] = useState([
    { id: 1, text: "Buy groceries", cat: "personal", done: false },
    { id: 2, text: "Review PR", cat: "work", done: true },
    { id: 3, text: "Exercise", cat: "health", done: false },
  ]);
  const [input, setInput] = useState("");
  const [cat, setCat] = useState("personal");
  const [filterCat, setFilterCat] = useState("all");
  const cats = ["personal", "work", "health"];

  const addTodo = () => {
    if (!input.trim()) return;
    setTodos(p => [...p, { id: Date.now(), text: input.trim(), cat, done: false }]);
    setInput("");
  };

  const toggle = (id) => setTodos(p => p.map(t => t.id === id ? { ...t, done: !t.done } : t));
  const remove = (id) => setTodos(p => p.filter(t => t.id !== id));

  const filtered = filterCat === "all" ? todos : todos.filter(t => t.cat === filterCat);

  return (
    <div className="max-w-md mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Todos</h2>
      <div className="flex gap-2 mb-4">
        {["all", ...cats].map(c => (
          <button key={c} onClick={() => setFilterCat(c)}
            className={"px-3 py-1 rounded text-xs capitalize " + (filterCat === c ? "bg-blue-600 text-white" : "bg-gray-100")}>
            {c}
          </button>
        ))}
      </div>
      <div className="flex gap-2 mb-4">
        <input className="flex-1 border rounded px-3 py-2 text-sm" value={input}
          onChange={e => setInput(e.target.value)} placeholder="New todo..." />
        <select className="border rounded px-2 text-sm" value={cat} onChange={e => setCat(e.target.value)}>
          {cats.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <button onClick={addTodo} className="bg-blue-600 text-white px-3 rounded text-sm">Add</button>
      </div>
      <div className="space-y-1">
        {filtered.map(t => (
          <div key={t.id} className="flex items-center gap-2 border rounded p-2 text-sm">
            <input type="checkbox" checked={t.done} onChange={() => toggle(t.id)} />
            <span className={t.done ? "line-through text-gray-400 flex-1" : "flex-1"}>{t.text}</span>
            <span className="text-xs bg-gray-100 rounded px-2 py-0.5">{t.cat}</span>
            <button onClick={() => remove(t.id)} className="text-red-400 text-xs">x</button>
          </div>
        ))}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },

  // ─── UI COMPONENTS ───
  {
    title: "Toast Notification System",
    description: "Toast notification system with auto-dismiss and multiple types",
    category: "ui-component",
    tags: ["toast", "notification", "alert", "message", "snackbar", "popup"],
    complexity: "moderate",
    code: `function App() {
  const [toasts, setToasts] = useState([]);

  const addToast = (type) => {
    const msgs = { success: "Action completed!", error: "Something went wrong.", info: "Here is some info." };
    const id = Date.now();
    setToasts(p => [...p, { id, type, message: msgs[type] }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 3000);
  };

  const colors = { success: "bg-green-500", error: "bg-red-500", info: "bg-blue-500" };

  return (
    <div className="p-8">
      <h2 className="text-2xl font-bold mb-4">Toast Demo</h2>
      <div className="flex gap-2">
        <button onClick={() => addToast("success")} className="bg-green-600 text-white px-4 py-2 rounded text-sm">Success</button>
        <button onClick={() => addToast("error")} className="bg-red-600 text-white px-4 py-2 rounded text-sm">Error</button>
        <button onClick={() => addToast("info")} className="bg-blue-600 text-white px-4 py-2 rounded text-sm">Info</button>
      </div>
      <div className="fixed top-4 right-4 space-y-2 z-50">
        {toasts.map(t => (
          <div key={t.id} className={"text-white px-4 py-3 rounded shadow-lg text-sm flex items-center gap-2 animate-slideIn " + colors[t.type]}>
            <span>{t.message}</span>
            <button onClick={() => setToasts(p => p.filter(x => x.id !== t.id))} className="ml-2 opacity-70">\\u2715</button>
          </div>
        ))}
      </div>
      <style>{".animate-slideIn { animation: slideIn 0.3s ease; } @keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }"}</style>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Modal Dialog with Backdrop",
    description: "Reusable modal component with backdrop overlay and escape key support",
    category: "ui-component",
    tags: ["modal", "dialog", "backdrop", "overlay", "popup", "close"],
    complexity: "simple",
    code: `function Modal({ open, onClose, title, children }) {
  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") onClose(); };
    if (open) document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-lg p-6 w-full max-w-md shadow-xl">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold">{title}</h3>
          <button onClick={onClose} className="text-gray-400 text-xl">\\u2715</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function App() {
  const [open, setOpen] = useState(false);
  return (
    <div className="p-8">
      <button onClick={() => setOpen(true)} className="bg-blue-600 text-white px-4 py-2 rounded">Open Modal</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Confirm Action">
        <p className="text-gray-600 mb-4">Are you sure you want to proceed?</p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setOpen(false)} className="px-4 py-2 border rounded text-sm">Cancel</button>
          <button onClick={() => setOpen(false)} className="px-4 py-2 bg-blue-600 text-white rounded text-sm">Confirm</button>
        </div>
      </Modal>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Dropdown Menu with Search",
    description: "Searchable dropdown menu with keyboard navigation",
    category: "ui-component",
    tags: ["dropdown", "menu", "search", "select", "combobox", "autocomplete"],
    complexity: "moderate",
    code: `function App() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const options = ["React", "Vue", "Angular", "Svelte", "Next.js", "Nuxt", "Remix", "Astro"];

  const filtered = options.filter(o => o.toLowerCase().includes(search.toLowerCase()));
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="max-w-xs mx-auto p-8">
      <h2 className="text-2xl font-bold mb-4">Select Framework</h2>
      <div ref={ref} className="relative">
        <button onClick={() => setOpen(!open)}
          className="w-full border rounded px-3 py-2 text-left text-sm flex justify-between items-center">
          <span>{selected || "Choose..."}</span>
          <span className="text-gray-400">{open ? "\\u25B2" : "\\u25BC"}</span>
        </button>
        {open && (
          <div className="absolute top-full left-0 right-0 mt-1 border rounded bg-white shadow-lg z-10">
            <input className="w-full border-b px-3 py-2 text-sm" placeholder="Search..."
              value={search} onChange={e => setSearch(e.target.value)} autoFocus />
            <div className="max-h-48 overflow-auto">
              {filtered.map(o => (
                <div key={o} onClick={() => { setSelected(o); setOpen(false); setSearch(""); }}
                  className={"px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 " + (selected === o ? "bg-blue-100" : "")}>
                  {o}
                </div>
              ))}
              {filtered.length === 0 && <p className="px-3 py-2 text-sm text-gray-400">No results</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Accordion Collapsible Sections",
    description: "Accordion component with expand/collapse sections and smooth transitions",
    category: "ui-component",
    tags: ["accordion", "collapsible", "expand", "collapse", "faq", "sections"],
    complexity: "simple",
    code: `function AccordionItem({ title, children, open, onClick }) {
  return (
    <div className="border-b">
      <button onClick={onClick} className="w-full flex justify-between items-center py-3 px-4 text-left text-sm font-medium">
        <span>{title}</span>
        <span className={"transition-transform " + (open ? "rotate-180" : "")}>\\u25BC</span>
      </button>
      {open && <div className="px-4 pb-3 text-sm text-gray-600">{children}</div>}
    </div>
  );
}

function App() {
  const [openIdx, setOpenIdx] = useState(0);
  const items = [
    { title: "What is React?", content: "React is a JavaScript library for building user interfaces with reusable components." },
    { title: "How do hooks work?", content: "Hooks let you use state and lifecycle features in function components without classes." },
    { title: "What is JSX?", content: "JSX is a syntax extension for JavaScript that looks like HTML and compiles to React elements." },
    { title: "Is React free?", content: "Yes, React is open-source and free to use under the MIT license." },
  ];

  return (
    <div className="max-w-lg mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">FAQ</h2>
      <div className="border rounded">
        {items.map((item, i) => (
          <AccordionItem key={i} title={item.title} open={openIdx === i}
            onClick={() => setOpenIdx(openIdx === i ? -1 : i)}>
            {item.content}
          </AccordionItem>
        ))}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Progress Stepper Component",
    description: "Step-by-step progress indicator with active, completed, and pending states",
    category: "ui-component",
    tags: ["progress", "stepper", "steps", "indicator", "wizard", "status"],
    complexity: "simple",
    code: `function App() {
  const [current, setCurrent] = useState(1);
  const steps = ["Account", "Profile", "Payment", "Review"];

  return (
    <div className="max-w-xl mx-auto p-6">
      <h2 className="text-2xl font-bold mb-6">Checkout</h2>
      <div className="flex items-center mb-8">
        {steps.map((s, i) => (
          <div key={s} className="flex items-center flex-1">
            <div className={"w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium " +
              (i < current ? "bg-green-500 text-white" : i === current ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-500")}>
              {i < current ? "\\u2713" : i + 1}
            </div>
            <span className={"text-xs ml-2 " + (i === current ? "font-semibold" : "text-gray-500")}>{s}</span>
            {i < steps.length - 1 && <div className={"flex-1 h-0.5 mx-2 " + (i < current ? "bg-green-500" : "bg-gray-200")} />}
          </div>
        ))}
      </div>
      <div className="border rounded p-6 mb-4 text-center text-gray-500">
        Content for step: <strong>{steps[current]}</strong>
      </div>
      <div className="flex justify-between">
        <button onClick={() => setCurrent(c => Math.max(0, c - 1))} disabled={current === 0}
          className="px-4 py-2 border rounded text-sm disabled:opacity-30">Previous</button>
        <button onClick={() => setCurrent(c => Math.min(steps.length - 1, c + 1))} disabled={current === steps.length - 1}
          className="px-4 py-2 bg-blue-600 text-white rounded text-sm disabled:opacity-50">Next</button>
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },

  // ─── CHARTS & VISUALIZATION ───
  {
    title: "Bar Chart with Recharts",
    description: "Recharts bar chart with custom colors and tooltips",
    category: "chart",
    tags: ["chart", "bar", "recharts", "visualization", "data", "graph"],
    complexity: "simple",
    code: `function App() {
  const data = [
    { name: "Jan", sales: 4000 }, { name: "Feb", sales: 3000 },
    { name: "Mar", sales: 5000 }, { name: "Apr", sales: 4500 },
    { name: "May", sales: 6000 }, { name: "Jun", sales: 5500 },
  ];

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Monthly Sales</h2>
      <Recharts.ResponsiveContainer width="100%" height={300}>
        <Recharts.BarChart data={data}>
          <Recharts.CartesianGrid strokeDasharray="3 3" />
          <Recharts.XAxis dataKey="name" />
          <Recharts.YAxis />
          <Recharts.Tooltip />
          <Recharts.Bar dataKey="sales" fill="#3b82f6" radius={[4, 4, 0, 0]} />
        </Recharts.BarChart>
      </Recharts.ResponsiveContainer>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Line Chart with Tooltips",
    description: "Recharts line chart with tooltips and multiple data series",
    category: "chart",
    tags: ["chart", "line", "recharts", "tooltip", "series", "trend"],
    complexity: "simple",
    code: `function App() {
  const data = [
    { month: "Jan", revenue: 4000, costs: 2400 },
    { month: "Feb", revenue: 3000, costs: 1398 },
    { month: "Mar", revenue: 5000, costs: 3800 },
    { month: "Apr", revenue: 4780, costs: 3908 },
    { month: "May", revenue: 5890, costs: 4800 },
    { month: "Jun", revenue: 6390, costs: 3800 },
  ];

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Revenue vs Costs</h2>
      <Recharts.ResponsiveContainer width="100%" height={300}>
        <Recharts.LineChart data={data}>
          <Recharts.CartesianGrid strokeDasharray="3 3" />
          <Recharts.XAxis dataKey="month" />
          <Recharts.YAxis />
          <Recharts.Tooltip />
          <Recharts.Legend />
          <Recharts.Line type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={2} />
          <Recharts.Line type="monotone" dataKey="costs" stroke="#ef4444" strokeWidth={2} />
        </Recharts.LineChart>
      </Recharts.ResponsiveContainer>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Pie/Donut Chart",
    description: "Recharts pie/donut chart with labels and custom colors",
    category: "chart",
    tags: ["chart", "pie", "donut", "recharts", "percentage", "distribution"],
    complexity: "simple",
    code: `function App() {
  const data = [
    { name: "Desktop", value: 55, color: "#3b82f6" },
    { name: "Mobile", value: 30, color: "#10b981" },
    { name: "Tablet", value: 15, color: "#f59e0b" },
  ];

  return (
    <div className="max-w-md mx-auto p-6 text-center">
      <h2 className="text-2xl font-bold mb-4">Traffic Sources</h2>
      <Recharts.ResponsiveContainer width="100%" height={300}>
        <Recharts.PieChart>
          <Recharts.Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%"
            innerRadius={60} outerRadius={100} label={({ name, percent }) => name + " " + (percent * 100).toFixed(0) + "%"}>
            {data.map((d, i) => <Recharts.Cell key={i} fill={d.color} />)}
          </Recharts.Pie>
          <Recharts.Tooltip />
        </Recharts.PieChart>
      </Recharts.ResponsiveContainer>
      <div className="flex justify-center gap-4 mt-4">
        {data.map(d => (
          <div key={d.name} className="flex items-center gap-1 text-sm">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }} />
            {d.name}
          </div>
        ))}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Stats Dashboard with Metric Cards",
    description: "Dashboard with metric cards showing key stats and trends",
    category: "chart",
    tags: ["dashboard", "stats", "metrics", "cards", "kpi", "analytics"],
    complexity: "simple",
    code: `function StatCard({ title, value, change, positive }) {
  return (
    <div className="border rounded-lg p-4">
      <p className="text-sm text-gray-500">{title}</p>
      <p className="text-2xl font-bold mt-1">{value}</p>
      <p className={"text-sm mt-1 " + (positive ? "text-green-600" : "text-red-500")}>
        {positive ? "\\u2191" : "\\u2193"} {change}
      </p>
    </div>
  );
}

function App() {
  const stats = [
    { title: "Revenue", value: "$48,200", change: "12.5%", positive: true },
    { title: "Users", value: "2,340", change: "8.1%", positive: true },
    { title: "Orders", value: "1,210", change: "3.2%", positive: false },
    { title: "Conversion", value: "3.6%", change: "0.4%", positive: true },
  ];

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">Dashboard</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(s => <StatCard key={s.title} {...s} />)}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Sparkline Inline Charts",
    description: "Tiny inline sparkline charts for embedding in tables or lists",
    category: "chart",
    tags: ["sparkline", "inline", "chart", "mini", "trend", "svg"],
    complexity: "simple",
    code: `function Sparkline({ data, color = "#3b82f6", width = 80, height = 24 }) {
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - ((v - min) / range) * height;
    return x + "," + y;
  }).join(" ");

  return (
    <svg width={width} height={height} className="inline-block">
      <polyline fill="none" stroke={color} strokeWidth="1.5" points={points} />
    </svg>
  );
}

function App() {
  const metrics = [
    { name: "Revenue", value: "$48K", data: [30, 40, 35, 50, 49, 60, 70], trend: "up" },
    { name: "Users", value: "2.3K", data: [200, 220, 210, 250, 260, 240, 280], trend: "up" },
    { name: "Bounce Rate", value: "34%", data: [40, 38, 42, 35, 30, 33, 34], trend: "down" },
    { name: "Latency", value: "120ms", data: [150, 140, 130, 125, 120, 118, 120], trend: "down" },
  ];

  return (
    <div className="max-w-md mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Metrics</h2>
      <div className="space-y-3">
        {metrics.map(m => (
          <div key={m.name} className="flex items-center justify-between border rounded p-3">
            <div>
              <p className="text-sm text-gray-500">{m.name}</p>
              <p className="text-lg font-bold">{m.value}</p>
            </div>
            <Sparkline data={m.data} color={m.trend === "up" ? "#10b981" : "#ef4444"} />
          </div>
        ))}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },

  // ─── AUTHENTICATION PATTERNS ───
  {
    title: "Login Form with Validation",
    description: "Login form with email/password validation and submit handling",
    category: "auth",
    tags: ["login", "auth", "form", "validation", "email", "password", "sign-in"],
    complexity: "simple",
    code: `function App() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.email) errs.email = "Required";
    else if (!/\\S+@\\S+\\.\\S+/.test(form.email)) errs.email = "Invalid email";
    if (!form.password) errs.password = "Required";
    else if (form.password.length < 6) errs.password = "Min 6 chars";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    setTimeout(() => { setLoading(false); alert("Logged in!"); }, 1000);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-lg shadow-md w-full max-w-sm space-y-4">
        <h2 className="text-2xl font-bold text-center">Sign In</h2>
        <div>
          <input className={"w-full border rounded px-3 py-2 text-sm " + (errors.email ? "border-red-500" : "")}
            placeholder="Email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
          {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
        </div>
        <div>
          <input className={"w-full border rounded px-3 py-2 text-sm " + (errors.password ? "border-red-500" : "")}
            type="password" placeholder="Password" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} />
          {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
        </div>
        <button type="submit" disabled={loading}
          className="w-full bg-blue-600 text-white py-2 rounded font-medium disabled:opacity-50">
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Protected Route Wrapper",
    description: "Route wrapper that checks auth state and redirects to login",
    category: "auth",
    tags: ["protected", "route", "auth", "guard", "redirect", "private"],
    complexity: "simple",
    code: `function ProtectedRoute({ children, isAuth }) {
  if (!isAuth) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h2 className="text-xl font-bold mb-2">Access Denied</h2>
        <p className="text-gray-500 mb-4">Please sign in to view this page.</p>
        <button onClick={() => window.__setAuth(true)} className="bg-blue-600 text-white px-4 py-2 rounded text-sm">Sign In</button>
      </div>
    </div>
  );
  return children;
}

function Dashboard() {
  return <div className="p-6"><h2 className="text-2xl font-bold">Dashboard</h2><p className="text-gray-500">Welcome back!</p></div>;
}

function App() {
  const [isAuth, setIsAuth] = useState(false);
  window.__setAuth = setIsAuth;

  return (
    <div>
      <header className="flex items-center justify-between px-6 py-3 border-b">
        <h1 className="font-bold">MyApp</h1>
        <button onClick={() => setIsAuth(!isAuth)}
          className={"px-3 py-1 rounded text-sm " + (isAuth ? "bg-red-100 text-red-600" : "bg-blue-100 text-blue-600")}>
          {isAuth ? "Sign Out" : "Sign In"}
        </button>
      </header>
      <ProtectedRoute isAuth={isAuth}><Dashboard /></ProtectedRoute>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Session Timeout Warning",
    description: "Session timer with inactivity warning modal and auto-logout",
    category: "auth",
    tags: ["session", "timeout", "warning", "inactivity", "auto-logout", "timer"],
    complexity: "moderate",
    code: `function App() {
  const [active, setActive] = useState(true);
  const [showWarning, setShowWarning] = useState(false);
  const [countdown, setCountdown] = useState(10);
  const timerRef = useRef(null);
  const warnRef = useRef(null);

  const resetTimer = useCallback(() => {
    clearTimeout(timerRef.current);
    clearInterval(warnRef.current);
    setShowWarning(false);
    setCountdown(10);
    if (!active) return;
    timerRef.current = setTimeout(() => {
      setShowWarning(true);
      let c = 10;
      warnRef.current = setInterval(() => {
        c--;
        setCountdown(c);
        if (c <= 0) { clearInterval(warnRef.current); setActive(false); setShowWarning(false); }
      }, 1000);
    }, 5000);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    resetTimer();
    const events = ["mousedown", "keydown", "scroll", "touchstart"];
    events.forEach(e => window.addEventListener(e, resetTimer));
    return () => { events.forEach(e => window.removeEventListener(e, resetTimer)); clearTimeout(timerRef.current); clearInterval(warnRef.current); };
  }, [active, resetTimer]);

  if (!active) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h2 className="text-xl font-bold mb-2">Session Expired</h2>
        <button onClick={() => setActive(true)} className="bg-blue-600 text-white px-4 py-2 rounded text-sm">Sign In Again</button>
      </div>
    </div>
  );

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-2">Active Session</h2>
      <p className="text-gray-500">Idle for 5s triggers warning. Move mouse to stay active.</p>
      {showWarning && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 text-center">
            <h3 className="text-lg font-bold mb-2">Session Expiring</h3>
            <p className="text-gray-500 mb-4">Logging out in {countdown}s</p>
            <button onClick={resetTimer} className="bg-blue-600 text-white px-4 py-2 rounded text-sm">Stay Signed In</button>
          </div>
        </div>
      )}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Password Strength Meter",
    description: "Password input with real-time strength indicator and requirements",
    category: "auth",
    tags: ["password", "strength", "meter", "security", "validation", "requirements"],
    complexity: "simple",
    code: `function App() {
  const [pw, setPw] = useState("");

  const checks = [
    { label: "8+ characters", test: pw.length >= 8 },
    { label: "Uppercase letter", test: /[A-Z]/.test(pw) },
    { label: "Lowercase letter", test: /[a-z]/.test(pw) },
    { label: "Number", test: /[0-9]/.test(pw) },
    { label: "Special character", test: /[^A-Za-z0-9]/.test(pw) },
  ];

  const score = checks.filter(c => c.test).length;
  const colors = ["bg-red-500", "bg-red-400", "bg-yellow-400", "bg-green-400", "bg-green-500"];
  const labels = ["Very Weak", "Weak", "Fair", "Good", "Strong"];

  return (
    <div className="max-w-sm mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Password Strength</h2>
      <input type="password" className="w-full border rounded px-3 py-2 mb-3" placeholder="Enter password"
        value={pw} onChange={e => setPw(e.target.value)} />
      <div className="flex gap-1 mb-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className={"h-1.5 flex-1 rounded " + (i < score ? colors[score - 1] : "bg-gray-200")} />
        ))}
      </div>
      {pw && <p className="text-sm font-medium mb-3">{labels[score - 1] || "Very Weak"}</p>}
      <ul className="space-y-1">
        {checks.map(c => (
          <li key={c.label} className={"text-xs flex items-center gap-1 " + (c.test ? "text-green-600" : "text-gray-400")}>
            <span>{c.test ? "\\u2713" : "\\u2717"}</span> {c.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Social Login Buttons",
    description: "OAuth-style social login buttons with provider branding",
    category: "auth",
    tags: ["oauth", "social", "login", "google", "github", "buttons", "provider"],
    complexity: "simple",
    code: `function SocialButton({ provider, color, children, onClick }) {
  return (
    <button onClick={onClick}
      className="w-full flex items-center justify-center gap-3 border rounded-lg py-2.5 px-4 text-sm font-medium hover:opacity-90 transition-opacity"
      style={{ backgroundColor: color, color: "#fff", border: "none" }}>
      {children}
      <span>Continue with {provider}</span>
    </button>
  );
}

function App() {
  const [status, setStatus] = useState("");

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-sm space-y-3">
        <h2 className="text-2xl font-bold text-center mb-6">Sign In</h2>
        <SocialButton provider="Google" color="#4285F4" onClick={() => setStatus("Google")}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="white"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/></svg>
        </SocialButton>
        <SocialButton provider="GitHub" color="#333" onClick={() => setStatus("GitHub")}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="white"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.43 9.8 8.21 11.39.6.11.82-.26.82-.58v-2.03c-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.21.08 1.85 1.24 1.85 1.24 1.07 1.84 2.81 1.31 3.5 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6.02 0c2.28-1.55 3.29-1.23 3.29-1.23.66 1.66.24 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.63-5.48 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.22.7.82.58A12.01 12.01 0 0 0 24 12c0-6.63-5.37-12-12-12z"/></svg>
        </SocialButton>
        <div className="relative my-4"><div className="absolute inset-0 flex items-center"><div className="w-full border-t" /></div><div className="relative flex justify-center text-xs"><span className="bg-white px-2 text-gray-400">OR</span></div></div>
        <input className="w-full border rounded px-3 py-2 text-sm" placeholder="Email address" />
        <button className="w-full bg-blue-600 text-white py-2 rounded text-sm font-medium">Continue with Email</button>
        {status && <p className="text-center text-sm text-green-600 mt-2">Selected: {status}</p>}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },

  // ─── ANIMATION & INTERACTION ───
  {
    title: "Skeleton Loading Placeholder",
    description: "Skeleton loading placeholders for content that is being fetched",
    category: "animation",
    tags: ["skeleton", "loading", "placeholder", "shimmer", "content", "lazy"],
    complexity: "simple",
    code: `function Skeleton({ className }) {
  return <div className={"bg-gray-200 rounded animate-pulse " + className} />;
}

function App() {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => { const t = setTimeout(() => setLoaded(true), 2000); return () => clearTimeout(t); }, []);

  if (!loaded) return (
    <div className="max-w-md mx-auto p-6 space-y-4">
      <Skeleton className="h-8 w-48" />
      {[1,2,3].map(i => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="w-12 h-12 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="max-w-md mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Users</h2>
      {["Alice", "Bob", "Carol"].map(name => (
        <div key={name} className="flex items-center gap-3 mb-3">
          <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center font-bold text-blue-600">{name[0]}</div>
          <div>
            <p className="font-medium">{name}</p>
            <p className="text-sm text-gray-500">Active now</p>
          </div>
        </div>
      ))}
      <button onClick={() => setLoaded(false)} className="mt-4 text-sm text-blue-600">Reload</button>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Slide-in Sidebar Animation",
    description: "Animated sidebar that slides in from the left with overlay",
    category: "animation",
    tags: ["sidebar", "slide", "animation", "transition", "overlay", "drawer"],
    complexity: "simple",
    code: `function App() {
  const [open, setOpen] = useState(false);

  return (
    <div className="p-6">
      <button onClick={() => setOpen(true)} className="bg-blue-600 text-white px-4 py-2 rounded text-sm">Open Sidebar</button>

      {open && <div className="fixed inset-0 bg-black/40 z-40" onClick={() => setOpen(false)} />}

      <div className={"fixed top-0 left-0 h-full w-72 bg-white shadow-xl z-50 transition-transform duration-300 " +
        (open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-bold">Menu</h3>
          <button onClick={() => setOpen(false)} className="text-gray-400 text-xl">\\u2715</button>
        </div>
        <nav className="p-4 space-y-1">
          {["Home", "Profile", "Settings", "Help"].map(item => (
            <a key={item} href="#" className="block px-3 py-2 rounded text-sm hover:bg-gray-100">{item}</a>
          ))}
        </nav>
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Drag-and-Drop List Reorder",
    description: "Reorderable list using HTML5 drag and drop API",
    category: "animation",
    tags: ["drag", "drop", "reorder", "list", "sortable", "dnd"],
    complexity: "moderate",
    code: `function App() {
  const [items, setItems] = useState(["Design", "Develop", "Test", "Deploy", "Monitor"]);
  const [dragIdx, setDragIdx] = useState(null);
  const [overIdx, setOverIdx] = useState(null);

  const handleDrop = () => {
    if (dragIdx === null || overIdx === null || dragIdx === overIdx) return;
    const copy = [...items];
    const [moved] = copy.splice(dragIdx, 1);
    copy.splice(overIdx, 0, moved);
    setItems(copy);
    setDragIdx(null);
    setOverIdx(null);
  };

  return (
    <div className="max-w-sm mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Reorder Tasks</h2>
      <div className="space-y-1">
        {items.map((item, i) => (
          <div key={item} draggable
            onDragStart={() => setDragIdx(i)}
            onDragOver={(e) => { e.preventDefault(); setOverIdx(i); }}
            onDrop={handleDrop}
            onDragEnd={() => { setDragIdx(null); setOverIdx(null); }}
            className={"flex items-center gap-2 border rounded p-3 text-sm cursor-grab active:cursor-grabbing transition-colors " +
              (dragIdx === i ? "opacity-50" : "") + (overIdx === i && dragIdx !== i ? " border-blue-400 bg-blue-50" : "")}>
            <span className="text-gray-400">:::</span>
            <span>{item}</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-gray-400 mt-3">Drag items to reorder</p>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Typewriter Text Effect",
    description: "Typewriter animation effect that types text character by character",
    category: "animation",
    tags: ["typewriter", "text", "animation", "typing", "effect", "character"],
    complexity: "simple",
    code: `function App() {
  const [displayed, setDisplayed] = useState("");
  const [idx, setIdx] = useState(0);
  const texts = ["Hello, World!", "Welcome to React.", "Build amazing apps."];
  const [textIdx, setTextIdx] = useState(0);

  useEffect(() => {
    const text = texts[textIdx];
    if (idx < text.length) {
      const t = setTimeout(() => { setDisplayed(text.slice(0, idx + 1)); setIdx(idx + 1); }, 60);
      return () => clearTimeout(t);
    } else {
      const t = setTimeout(() => { setIdx(0); setDisplayed(""); setTextIdx((textIdx + 1) % texts.length); }, 1500);
      return () => clearTimeout(t);
    }
  }, [idx, textIdx]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold font-mono">
          {displayed}<span className="animate-pulse">|</span>
        </h1>
        <p className="text-gray-400 text-sm mt-4">Typewriter effect with React</p>
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Smooth Scroll-to-Section",
    description: "Navigation with smooth scrolling to page sections",
    category: "animation",
    tags: ["scroll", "smooth", "section", "navigation", "anchor", "scroll-to"],
    complexity: "simple",
    code: `function App() {
  const sections = ["Home", "Features", "Pricing", "Contact"];
  const refs = useRef({});

  const scrollTo = (id) => {
    refs.current[id]?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div>
      <nav className="sticky top-0 z-10 bg-white border-b flex gap-1 p-2">
        {sections.map(s => (
          <button key={s} onClick={() => scrollTo(s)}
            className="px-3 py-1.5 rounded text-sm hover:bg-gray-100">{s}</button>
        ))}
      </nav>
      {sections.map((s, i) => (
        <section key={s} ref={el => refs.current[s] = el}
          className="min-h-screen flex items-center justify-center"
          style={{ backgroundColor: i % 2 === 0 ? "#f9fafb" : "#fff" }}>
          <div className="text-center">
            <h2 className="text-3xl font-bold mb-2">{s}</h2>
            <p className="text-gray-500">Section content for {s}</p>
          </div>
        </section>
      ))}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },

  // ─── SEARCH & FILTERING ───
  {
    title: "Search with Highlighting",
    description: "Search input that highlights matching text in results",
    category: "search",
    tags: ["search", "highlight", "match", "text", "debounce", "filter"],
    complexity: "moderate",
    code: `function Highlight({ text, query }) {
  if (!query) return <span>{text}</span>;
  const regex = new RegExp("(" + query.replace(/[.*+?^\${}()|[\\]\\\\]/g, "\\\\$&") + ")", "gi");
  const parts = text.split(regex);
  return <span>{parts.map((p, i) => regex.test(p) ? <mark key={i} className="bg-yellow-200 px-0.5 rounded">{p}</mark> : p)}</span>;
}

function App() {
  const [query, setQuery] = useState("");
  const items = ["React Hooks Guide", "TypeScript Basics", "Node.js Best Practices", "CSS Grid Tutorial", "GraphQL Introduction", "Docker Fundamentals"];
  const filtered = items.filter(i => i.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="max-w-md mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Search Articles</h2>
      <input className="w-full border rounded px-3 py-2 mb-4 text-sm" placeholder="Search..."
        value={query} onChange={e => setQuery(e.target.value)} />
      <div className="space-y-2">
        {filtered.map(item => (
          <div key={item} className="border rounded p-3 text-sm">
            <Highlight text={item} query={query} />
          </div>
        ))}
        {filtered.length === 0 && <p className="text-gray-400 text-sm text-center py-4">No results</p>}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Multi-facet Filter Panel",
    description: "Filter panel with multiple facets like checkboxes, range, and select",
    category: "search",
    tags: ["filter", "facet", "multi", "panel", "checkbox", "range", "select"],
    complexity: "moderate",
    code: `function App() {
  const [cats, setCats] = useState([]);
  const [priceRange, setPriceRange] = useState(100);
  const [sort, setSort] = useState("name");

  const allProducts = [
    { name: "Widget A", cat: "tools", price: 19 },
    { name: "Gadget B", cat: "electronics", price: 49 },
    { name: "Tool C", cat: "tools", price: 29 },
    { name: "Device D", cat: "electronics", price: 89 },
    { name: "Supply E", cat: "supplies", price: 9 },
    { name: "Gizmo F", cat: "electronics", price: 39 },
  ];

  const toggleCat = (c) => setCats(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);

  const filtered = allProducts
    .filter(p => (cats.length === 0 || cats.includes(p.cat)) && p.price <= priceRange)
    .sort((a, b) => sort === "price" ? a.price - b.price : a.name.localeCompare(b.name));

  return (
    <div className="flex max-w-3xl mx-auto p-6 gap-6">
      <aside className="w-48 space-y-4">
        <div>
          <h3 className="font-semibold text-sm mb-2">Category</h3>
          {["tools", "electronics", "supplies"].map(c => (
            <label key={c} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={cats.includes(c)} onChange={() => toggleCat(c)} />
              <span className="capitalize">{c}</span>
            </label>
          ))}
        </div>
        <div>
          <h3 className="font-semibold text-sm mb-2">Max Price: \${priceRange}</h3>
          <input type="range" min={0} max={100} value={priceRange}
            onChange={e => setPriceRange(+e.target.value)} className="w-full" />
        </div>
        <div>
          <h3 className="font-semibold text-sm mb-2">Sort By</h3>
          <select className="w-full border rounded px-2 py-1 text-sm" value={sort} onChange={e => setSort(e.target.value)}>
            <option value="name">Name</option>
            <option value="price">Price</option>
          </select>
        </div>
      </aside>
      <main className="flex-1">
        <p className="text-sm text-gray-500 mb-3">{filtered.length} products</p>
        <div className="space-y-2">
          {filtered.map(p => (
            <div key={p.name} className="border rounded p-3 flex justify-between text-sm">
              <span>{p.name}</span>
              <span className="text-gray-500">\${p.price}</span>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Autocomplete Typeahead Input",
    description: "Autocomplete input with dropdown suggestions and keyboard navigation",
    category: "search",
    tags: ["autocomplete", "typeahead", "input", "suggestions", "dropdown", "combobox"],
    complexity: "moderate",
    code: `function App() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(-1);
  const options = ["React", "Redux", "Router", "Relay", "Recoil", "Remix", "Rollup", "Rust"];
  const filtered = options.filter(o => o.toLowerCase().startsWith(query.toLowerCase()));

  const handleKey = (e) => {
    if (e.key === "ArrowDown") setSelected(s => Math.min(s + 1, filtered.length - 1));
    else if (e.key === "ArrowUp") setSelected(s => Math.max(s - 1, 0));
    else if (e.key === "Enter" && selected >= 0) { setQuery(filtered[selected]); setOpen(false); setSelected(-1); }
    else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div className="max-w-sm mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Autocomplete</h2>
      <div className="relative">
        <input className="w-full border rounded px-3 py-2 text-sm" placeholder="Type 'R'..."
          value={query} onChange={e => { setQuery(e.target.value); setOpen(true); setSelected(-1); }}
          onFocus={() => setOpen(true)} onKeyDown={handleKey} />
        {open && query && filtered.length > 0 && (
          <div className="absolute top-full left-0 right-0 border rounded mt-1 bg-white shadow-lg z-10 max-h-48 overflow-auto">
            {filtered.map((opt, i) => (
              <div key={opt} onClick={() => { setQuery(opt); setOpen(false); }}
                className={"px-3 py-2 text-sm cursor-pointer " + (i === selected ? "bg-blue-100" : "hover:bg-gray-50")}>
                {opt}
              </div>
            ))}
          </div>
        )}
      </div>
      {query && !open && <p className="mt-3 text-sm text-gray-500">Selected: {query}</p>}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Tag-based Filtering",
    description: "Tag selection filter with visual toggle chips",
    category: "search",
    tags: ["tag", "filter", "chips", "toggle", "selection", "categories"],
    complexity: "simple",
    code: `function App() {
  const [activeTags, setActiveTags] = useState([]);
  const allTags = ["React", "TypeScript", "Node", "CSS", "GraphQL", "Docker"];
  const items = [
    { name: "Frontend App", tags: ["React", "TypeScript", "CSS"] },
    { name: "API Server", tags: ["Node", "TypeScript", "GraphQL"] },
    { name: "Microservice", tags: ["Node", "Docker", "GraphQL"] },
    { name: "Landing Page", tags: ["React", "CSS"] },
    { name: "Full Stack", tags: ["React", "Node", "TypeScript", "Docker"] },
  ];

  const toggleTag = (t) => setActiveTags(p => p.includes(t) ? p.filter(x => x !== t) : [...p, t]);
  const filtered = activeTags.length === 0 ? items : items.filter(i => activeTags.some(t => i.tags.includes(t)));

  return (
    <div className="max-w-lg mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Projects</h2>
      <div className="flex flex-wrap gap-2 mb-4">
        {allTags.map(tag => (
          <button key={tag} onClick={() => toggleTag(tag)}
            className={"px-3 py-1 rounded-full text-xs font-medium transition-colors " +
              (activeTags.includes(tag) ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600")}>
            {tag}
          </button>
        ))}
        {activeTags.length > 0 && (
          <button onClick={() => setActiveTags([])} className="text-xs text-gray-400 ml-1">Clear all</button>
        )}
      </div>
      <div className="space-y-2">
        {filtered.map(item => (
          <div key={item.name} className="border rounded p-3">
            <p className="font-medium text-sm">{item.name}</p>
            <div className="flex gap-1 mt-1">{item.tags.map(t => (
              <span key={t} className="text-xs bg-gray-100 rounded px-2 py-0.5">{t}</span>
            ))}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
  {
    title: "Sort Controls with Indicators",
    description: "Sort dropdown and direction toggle with visual indicators",
    category: "search",
    tags: ["sort", "controls", "order", "ascending", "descending", "indicator"],
    complexity: "simple",
    code: `function App() {
  const [sortKey, setSortKey] = useState("name");
  const [asc, setAsc] = useState(true);
  const data = [
    { name: "Alice", age: 28, score: 92 },
    { name: "Bob", age: 34, score: 85 },
    { name: "Carol", age: 22, score: 97 },
    { name: "Dave", age: 41, score: 78 },
    { name: "Eve", age: 30, score: 88 },
  ];

  const sorted = [...data].sort((a, b) => {
    const av = a[sortKey], bv = b[sortKey];
    const cmp = typeof av === "number" ? av - bv : String(av).localeCompare(String(bv));
    return asc ? cmp : -cmp;
  });

  return (
    <div className="max-w-md mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">Sort Controls</h2>
      <div className="flex items-center gap-3 mb-4">
        <label className="text-sm text-gray-500">Sort by:</label>
        <select className="border rounded px-2 py-1 text-sm" value={sortKey} onChange={e => setSortKey(e.target.value)}>
          <option value="name">Name</option>
          <option value="age">Age</option>
          <option value="score">Score</option>
        </select>
        <button onClick={() => setAsc(!asc)}
          className="border rounded px-3 py-1 text-sm flex items-center gap-1">
          {asc ? "\\u2191 Asc" : "\\u2193 Desc"}
        </button>
      </div>
      <div className="space-y-1">
        {sorted.map(d => (
          <div key={d.name} className="flex justify-between border rounded p-3 text-sm">
            <span className="font-medium">{d.name}</span>
            <div className="flex gap-4 text-gray-500">
              <span>Age: {d.age}</span>
              <span>Score: {d.score}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);`,
  },
];

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/[\s-]+/)
    .filter(t => t.length > 1);
}

class CodeSnippetRAGService extends BaseService {
  private snippets: CodeSnippet[] = [];
  private index: TFIDFIndex = {
    vocabulary: new Set(),
    idf: new Map(),
    snippetVectors: new Map(),
  };

  constructor() {
    super("CodeSnippetRAGService");
    this.buildSnippets();
    this.buildIndex();
  }

  destroy(): void {
    this.snippets = [];
    this.index = { vocabulary: new Set(), idf: new Map(), snippetVectors: new Map() };
  }

  private buildSnippets(): void {
    this.snippets = CODE_SNIPPETS.map((s, i) => ({
      ...s,
      id: `snippet-${i + 1}`,
    }));
    this.log(`Loaded ${this.snippets.length} code snippets`);
  }

  private getSnippetTokens(snippet: CodeSnippet): string[] {
    const text = [
      snippet.title,
      snippet.description,
      snippet.category,
      ...snippet.tags,
      snippet.complexity,
    ].join(" ");
    return tokenize(text);
  }

  private buildIndex(): void {
    const docTokenSets: Map<string, string[]> = new Map();

    for (const snippet of this.snippets) {
      const tokens = this.getSnippetTokens(snippet);
      docTokenSets.set(snippet.id, tokens);
      for (const t of tokens) {
        this.index.vocabulary.add(t);
      }
    }

    const N = this.snippets.length;
    const docFreq: Map<string, number> = new Map();

    for (const tokens of docTokenSets.values()) {
      const unique = new Set(tokens);
      for (const t of unique) {
        docFreq.set(t, (docFreq.get(t) || 0) + 1);
      }
    }

    for (const [term, df] of docFreq.entries()) {
      this.index.idf.set(term, Math.log((N + 1) / (df + 1)) + 1);
    }

    for (const [id, tokens] of docTokenSets.entries()) {
      const tf: Map<string, number> = new Map();
      for (const t of tokens) {
        tf.set(t, (tf.get(t) || 0) + 1);
      }
      const maxTf = Math.max(...tf.values(), 1);
      const tfidf: Map<string, number> = new Map();
      for (const [term, count] of tf.entries()) {
        const normalizedTf = count / maxTf;
        const idf = this.index.idf.get(term) || 0;
        tfidf.set(term, normalizedTf * idf);
      }
      this.index.snippetVectors.set(id, tfidf);
    }

    this.log(`Built TF-IDF index with ${this.index.vocabulary.size} terms`);
  }

  private cosineSimilarity(queryVec: Map<string, number>, docVec: Map<string, number>): number {
    let dot = 0;
    let qMag = 0;
    let dMag = 0;

    for (const [term, qVal] of queryVec.entries()) {
      const dVal = docVec.get(term) || 0;
      dot += qVal * dVal;
      qMag += qVal * qVal;
    }

    for (const dVal of docVec.values()) {
      dMag += dVal * dVal;
    }

    const mag = Math.sqrt(qMag) * Math.sqrt(dMag);
    return mag === 0 ? 0 : dot / mag;
  }

  getAllSnippets(): CodeSnippet[] {
    return [...this.snippets];
  }

  getRelevantSnippets(prompt: string, maxResults: number = 3): CodeSnippet[] {
    const queryTokens = tokenize(prompt);
    if (queryTokens.length === 0) return [];

    const tf: Map<string, number> = new Map();
    for (const t of queryTokens) {
      tf.set(t, (tf.get(t) || 0) + 1);
    }
    const maxTf = Math.max(...tf.values(), 1);

    const queryVec: Map<string, number> = new Map();
    for (const [term, count] of tf.entries()) {
      const normalizedTf = count / maxTf;
      const idf = this.index.idf.get(term) || 0;
      queryVec.set(term, normalizedTf * idf);
    }

    const scores: { snippet: CodeSnippet; score: number }[] = [];

    for (const snippet of this.snippets) {
      const docVec = this.index.snippetVectors.get(snippet.id);
      if (!docVec) continue;
      const score = this.cosineSimilarity(queryVec, docVec);
      if (score > 0) {
        scores.push({ snippet, score });
      }
    }

    scores.sort((a, b) => b.score - a.score);

    const maxScore = scores.length > 0 ? scores[0].score : 1;
    for (const item of scores) {
      item.score = maxScore > 0 ? item.score / maxScore : 0;
    }

    return scores.slice(0, maxResults).map(s => s.snippet);
  }

  formatForPrompt(snippets: CodeSnippet[]): string {
    if (snippets.length === 0) return "";

    const lines: string[] = [
      "## REFERENCE EXAMPLES",
      "Here are relevant code patterns to follow. Use these as inspiration for structure and style:",
      "",
    ];

    for (const snippet of snippets) {
      lines.push(`### Example: ${snippet.title}`);
      lines.push(snippet.code);
      lines.push("");
    }

    return lines.join("\n");
  }

  augmentSystemPrompt(basePrompt: string, userMessage: string): string {
    const snippets = this.getRelevantSnippets(userMessage);
    if (snippets.length === 0) return basePrompt;

    const formatted = this.formatForPrompt(snippets);

    const templateMarker = "TEMPLATE:";
    const markerIdx = basePrompt.indexOf(templateMarker);

    if (markerIdx !== -1) {
      return basePrompt.slice(0, markerIdx) + "\n" + formatted + "\n" + basePrompt.slice(markerIdx);
    }

    return basePrompt + "\n\n" + formatted;
  }
}

export const codeSnippetRAGService = new CodeSnippetRAGService();
