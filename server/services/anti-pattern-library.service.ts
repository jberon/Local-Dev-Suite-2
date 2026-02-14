import { BaseService } from "../lib/base-service";
import logger from "../lib/logger";

export interface AntiPattern {
  id: string;
  category: string;
  title: string;
  badCode: string;
  goodCode: string;
  explanation: string;
  triggerKeywords: string[];
  severity: "critical" | "major" | "minor";
}

const SEVERITY_ORDER: Record<AntiPattern["severity"], number> = {
  critical: 0,
  major: 1,
  minor: 2,
};

const ANTI_PATTERNS: Omit<AntiPattern, "id">[] = [
  // ─── STATE MANAGEMENT ───
  {
    category: "state-management",
    title: "Direct state mutation",
    badCode: `const [items, setItems] = useState([]);
function addItem(item) {
  items.push(item); // Mutating state directly!
  setItems(items);  // Same reference, won't re-render
}`,
    goodCode: `const [items, setItems] = useState([]);
function addItem(item) {
  setItems(prev => [...prev, item]); // New array, triggers re-render
}`,
    explanation: "React uses reference equality to detect changes. Mutating state directly and passing the same reference won't trigger a re-render.",
    triggerKeywords: ["state", "push", "mutate", "array", "update", "items", "list", "add"],
    severity: "critical",
  },
  {
    category: "state-management",
    title: "Missing dependency array in useEffect",
    badCode: `const [count, setCount] = useState(0);
useEffect(() => {
  console.log(count);
  setCount(count + 1); // Runs every render = infinite loop
});`,
    goodCode: `const [count, setCount] = useState(0);
useEffect(() => {
  console.log(count);
}, [count]); // Only runs when count changes`,
    explanation: "Without a dependency array, useEffect runs after every render, which can cause infinite loops if it updates state.",
    triggerKeywords: ["useEffect", "effect", "dependency", "infinite", "loop", "render"],
    severity: "critical",
  },
  {
    category: "state-management",
    title: "Stale closure over state in callbacks",
    badCode: `const [count, setCount] = useState(0);
useEffect(() => {
  const id = setInterval(() => {
    setCount(count + 1); // Always uses initial count (0)
  }, 1000);
  return () => clearInterval(id);
}, []);`,
    goodCode: `const [count, setCount] = useState(0);
useEffect(() => {
  const id = setInterval(() => {
    setCount(prev => prev + 1); // Functional updater, always current
  }, 1000);
  return () => clearInterval(id);
}, []);`,
    explanation: "Closures capture the value of state at the time they are created. Use the functional updater form to always get the latest state.",
    triggerKeywords: ["closure", "stale", "interval", "setInterval", "callback", "timer", "counter"],
    severity: "critical",
  },
  {
    category: "state-management",
    title: "Setting state during render (infinite loop)",
    badCode: `function App() {
  const [count, setCount] = useState(0);
  setCount(count + 1); // Called during render = infinite loop!
  return <div>{count}</div>;
}`,
    goodCode: `function App() {
  const [count, setCount] = useState(0);
  const increment = () => setCount(c => c + 1);
  return <button onClick={increment}>{count}</button>;
}`,
    explanation: "Setting state directly in the render body causes an infinite re-render loop. State updates should happen in event handlers or effects.",
    triggerKeywords: ["render", "infinite", "loop", "setState", "during render"],
    severity: "critical",
  },
  {
    category: "state-management",
    title: "Not using functional updater for state based on previous value",
    badCode: `const [count, setCount] = useState(0);
function incrementTwice() {
  setCount(count + 1); // Both use same stale value
  setCount(count + 1); // Result: count + 1, not count + 2
}`,
    goodCode: `const [count, setCount] = useState(0);
function incrementTwice() {
  setCount(prev => prev + 1); // Uses latest value
  setCount(prev => prev + 1); // Result: count + 2
}`,
    explanation: "When updating state based on the previous value, use the functional updater to avoid batching issues where multiple updates use the same stale value.",
    triggerKeywords: ["increment", "counter", "previous", "updater", "batch", "count"],
    severity: "major",
  },
  {
    category: "state-management",
    title: "Mutating nested object state",
    badCode: `const [user, setUser] = useState({ name: "Alice", address: { city: "NYC" } });
function updateCity(city) {
  user.address.city = city; // Direct mutation!
  setUser(user);
}`,
    goodCode: `const [user, setUser] = useState({ name: "Alice", address: { city: "NYC" } });
function updateCity(city) {
  setUser(prev => ({ ...prev, address: { ...prev.address, city } }));
}`,
    explanation: "Nested object state must be updated immutably by spreading each level of nesting to create new references.",
    triggerKeywords: ["nested", "object", "spread", "immutable", "deep", "update"],
    severity: "major",
  },

  // ─── EVENT HANDLING ───
  {
    category: "event-handling",
    title: "Calling function instead of passing reference",
    badCode: `function App() {
  const handleClick = () => alert("clicked");
  return <button onClick={handleClick()}>Click</button>;
  // handleClick() is CALLED immediately during render!
}`,
    goodCode: `function App() {
  const handleClick = () => alert("clicked");
  return <button onClick={handleClick}>Click</button>;
  // Pass the reference, don't call it
}`,
    explanation: "onClick={fn()} calls the function during render and assigns its return value. Use onClick={fn} to pass the function reference.",
    triggerKeywords: ["onClick", "click", "handler", "button", "event", "callback"],
    severity: "critical",
  },
  {
    category: "event-handling",
    title: "Not preventing default on form submit",
    badCode: `function App() {
  const handleSubmit = () => {
    console.log("submitted");
    // Page reloads! Default form behavior not prevented.
  };
  return <form onSubmit={handleSubmit}><button type="submit">Go</button></form>;
}`,
    goodCode: `function App() {
  const handleSubmit = (e) => {
    e.preventDefault();
    console.log("submitted");
  };
  return <form onSubmit={handleSubmit}><button type="submit">Go</button></form>;
}`,
    explanation: "HTML forms submit and reload the page by default. Call e.preventDefault() to handle submission in JavaScript.",
    triggerKeywords: ["form", "submit", "preventDefault", "onSubmit"],
    severity: "critical",
  },
  {
    category: "event-handling",
    title: "Inline arrow in map without key",
    badCode: `{items.map((item) => (
  <div>{item.name}</div> // Missing key prop!
))}`,
    goodCode: `{items.map((item) => (
  <div key={item.id}>{item.name}</div>
))}`,
    explanation: "Every element in a list must have a unique key prop to help React identify which items changed, were added, or removed.",
    triggerKeywords: ["map", "list", "key", "render", "array", "loop"],
    severity: "critical",
  },
  {
    category: "event-handling",
    title: "Event handler directly modifying DOM",
    badCode: `function App() {
  const handleClick = () => {
    document.getElementById("output").innerHTML = "Updated!";
  };
  return <div><button onClick={handleClick}>Update</button><div id="output"></div></div>;
}`,
    goodCode: `function App() {
  const [text, setText] = useState("");
  return <div><button onClick={() => setText("Updated!")}>Update</button><div>{text}</div></div>;
}`,
    explanation: "Direct DOM manipulation bypasses React's virtual DOM, causing inconsistencies. Use state to drive UI changes.",
    triggerKeywords: ["DOM", "getElementById", "innerHTML", "document", "querySelector"],
    severity: "major",
  },

  // ─── HOOKS ───
  {
    category: "hooks",
    title: "Conditional hook calls",
    badCode: `function App({ isLoggedIn }) {
  if (isLoggedIn) {
    const [user, setUser] = useState(null); // Hook inside condition!
  }
  return <div>Hello</div>;
}`,
    goodCode: `function App({ isLoggedIn }) {
  const [user, setUser] = useState(null); // Always called
  if (!isLoggedIn) return <div>Please log in</div>;
  return <div>Hello {user?.name}</div>;
}`,
    explanation: "Hooks must be called in the same order every render. Putting hooks inside conditions or loops breaks this rule and causes bugs.",
    triggerKeywords: ["hook", "conditional", "if", "rules of hooks", "useState", "useEffect"],
    severity: "critical",
  },
  {
    category: "hooks",
    title: "useEffect without dependency array (infinite loop)",
    badCode: `function App() {
  const [data, setData] = useState(null);
  useEffect(() => {
    fetch("/api/data").then(r => r.json()).then(setData);
  }); // No dependency array = runs every render!
}`,
    goodCode: `function App() {
  const [data, setData] = useState(null);
  useEffect(() => {
    fetch("/api/data").then(r => r.json()).then(setData);
  }, []); // Empty array = runs once on mount
}`,
    explanation: "Without a dependency array, useEffect runs after every render. For data fetching, use an empty array to run once on mount.",
    triggerKeywords: ["useEffect", "fetch", "dependency", "mount", "once", "api"],
    severity: "critical",
  },
  {
    category: "hooks",
    title: "Not cleaning up subscriptions/timers in useEffect",
    badCode: `useEffect(() => {
  const id = setInterval(() => {
    setCount(c => c + 1);
  }, 1000);
  // No cleanup! Timer keeps running after unmount
}, []);`,
    goodCode: `useEffect(() => {
  const id = setInterval(() => {
    setCount(c => c + 1);
  }, 1000);
  return () => clearInterval(id); // Cleanup on unmount
}, []);`,
    explanation: "Effects that create subscriptions, timers, or event listeners must return a cleanup function to prevent memory leaks when the component unmounts.",
    triggerKeywords: ["cleanup", "unmount", "interval", "timer", "subscription", "listener", "memory leak"],
    severity: "critical",
  },
  {
    category: "hooks",
    title: "Using useEffect for derived state (should use useMemo)",
    badCode: `const [items, setItems] = useState([]);
const [filtered, setFiltered] = useState([]);
useEffect(() => {
  setFiltered(items.filter(i => i.active));
}, [items]); // Unnecessary effect + extra render`,
    goodCode: `const [items, setItems] = useState([]);
const filtered = useMemo(
  () => items.filter(i => i.active),
  [items]
); // Computed during render, no extra re-render`,
    explanation: "If a value can be computed from existing state/props, use useMemo instead of useEffect + setState. This avoids an extra render cycle.",
    triggerKeywords: ["useMemo", "derived", "computed", "filter", "transform", "calculate"],
    severity: "major",
  },
  {
    category: "hooks",
    title: "Calling hooks outside component body",
    badCode: `const [value, setValue] = useState("hello"); // Outside component!

function App() {
  return <div>{value}</div>;
}`,
    goodCode: `function App() {
  const [value, setValue] = useState("hello"); // Inside component
  return <div>{value}</div>;
}`,
    explanation: "Hooks can only be called inside React function components or custom hooks, never at the module level or in regular functions.",
    triggerKeywords: ["hook", "outside", "component", "module", "top level"],
    severity: "critical",
  },
  {
    category: "hooks",
    title: "useEffect with object dependency causing infinite loop",
    badCode: `function App({ userId }) {
  const options = { userId, limit: 10 };
  useEffect(() => {
    fetchData(options);
  }, [options]); // New object every render = infinite loop!
}`,
    goodCode: `function App({ userId }) {
  const options = useMemo(() => ({ userId, limit: 10 }), [userId]);
  useEffect(() => {
    fetchData(options);
  }, [options]); // Stable reference
}`,
    explanation: "Objects and arrays are compared by reference. Creating them inline in render means useEffect sees a new reference every render.",
    triggerKeywords: ["object", "reference", "dependency", "useMemo", "stable"],
    severity: "major",
  },

  // ─── JSX SYNTAX ───
  {
    category: "jsx-syntax",
    title: "Missing key prop in list rendering",
    badCode: `function List({ items }) {
  return (
    <ul>
      {items.map(item => (
        <li>{item.name}</li> // Missing key!
      ))}
    </ul>
  );
}`,
    goodCode: `function List({ items }) {
  return (
    <ul>
      {items.map(item => (
        <li key={item.id}>{item.name}</li>
      ))}
    </ul>
  );
}`,
    explanation: "React requires a unique key prop on each element in a list to efficiently track additions, removals, and reorders.",
    triggerKeywords: ["key", "list", "map", "render", "array", "warning"],
    severity: "critical",
  },
  {
    category: "jsx-syntax",
    title: "Using class instead of className",
    badCode: `return <div class="container">Hello</div>;
// 'class' is a reserved word in JavaScript!`,
    goodCode: `return <div className="container">Hello</div>;`,
    explanation: "In JSX, use className instead of class because class is a reserved keyword in JavaScript.",
    triggerKeywords: ["class", "className", "css", "style", "attribute"],
    severity: "major",
  },
  {
    category: "jsx-syntax",
    title: "Not wrapping adjacent JSX in fragment",
    badCode: `function App() {
  return (
    <h1>Title</h1>
    <p>Content</p>
  ); // Error: Adjacent JSX elements must be wrapped
}`,
    goodCode: `function App() {
  return (
    <>
      <h1>Title</h1>
      <p>Content</p>
    </>
  );
}`,
    explanation: "React components must return a single root element. Use a fragment (<>...</>) to wrap adjacent elements without adding extra DOM nodes.",
    triggerKeywords: ["fragment", "adjacent", "wrap", "root", "return", "multiple elements"],
    severity: "major",
  },
  {
    category: "jsx-syntax",
    title: "Unescaped HTML entities in JSX",
    badCode: `return <p>Price: 5 < 10 & valid</p>;
// < and & are interpreted as JSX/HTML!`,
    goodCode: `return <p>Price: 5 &lt; 10 &amp; valid</p>;
// Or use JavaScript expressions:
return <p>{"Price: 5 < 10 & valid"}</p>;`,
    explanation: "Characters like <, >, and & have special meaning in JSX. Use HTML entities or wrap in curly braces with a string.",
    triggerKeywords: ["entity", "escape", "html", "special character", "ampersand"],
    severity: "minor",
  },

  // ─── RENDERING ───
  {
    category: "rendering",
    title: "Rendering object directly in JSX",
    badCode: `const user = { name: "Alice", age: 30 };
return <div>{user}</div>;
// Error: Objects are not valid as a React child`,
    goodCode: `const user = { name: "Alice", age: 30 };
return <div>{user.name} ({user.age})</div>;
// Or: {JSON.stringify(user)}`,
    explanation: "React cannot render plain objects. Access specific properties or convert to string with JSON.stringify for debugging.",
    triggerKeywords: ["object", "render", "display", "child", "stringify"],
    severity: "critical",
  },
  {
    category: "rendering",
    title: "Using index as key when list is reorderable",
    badCode: `{items.map((item, index) => (
  <TodoItem key={index} item={item} />
  // Index keys break when items are reordered/deleted!
))}`,
    goodCode: `{items.map(item => (
  <TodoItem key={item.id} item={item} />
  // Use a stable unique identifier
))}`,
    explanation: "Using array index as key causes incorrect component reuse when items are reordered, added, or removed. Use a stable unique ID.",
    triggerKeywords: ["index", "key", "reorder", "sort", "delete", "todo", "list"],
    severity: "major",
  },
  {
    category: "rendering",
    title: "Not handling loading/error states",
    badCode: `function App() {
  const [data, setData] = useState(null);
  useEffect(() => {
    fetch("/api/data").then(r => r.json()).then(setData);
  }, []);
  return <div>{data.items.map(i => <p key={i.id}>{i.name}</p>)}</div>;
  // Crashes! data is null on first render
}`,
    goodCode: `function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useEffect(() => {
    fetch("/api/data")
      .then(r => { if (!r.ok) throw new Error("Failed"); return r.json(); })
      .then(d => { setData(d); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, []);
  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;
  return <div>{data.items.map(i => <p key={i.id}>{i.name}</p>)}</div>;
}`,
    explanation: "Always handle loading and error states when fetching data. Accessing properties on null/undefined data causes runtime crashes.",
    triggerKeywords: ["loading", "error", "fetch", "null", "undefined", "crash", "data"],
    severity: "critical",
  },
  {
    category: "rendering",
    title: "Returning undefined from component",
    badCode: `function Greeting({ name }) {
  if (!name) return; // Returns undefined!
  return <h1>Hello {name}</h1>;
}`,
    goodCode: `function Greeting({ name }) {
  if (!name) return null; // Explicitly return null
  return <h1>Hello {name}</h1>;
}`,
    explanation: "React components must return JSX, null, or a fragment. Returning undefined (implicit return) causes a rendering error.",
    triggerKeywords: ["return", "undefined", "null", "conditional", "component"],
    severity: "major",
  },

  // ─── DATA FETCHING ───
  {
    category: "data-fetching",
    title: "Fetch in component body (not in useEffect)",
    badCode: `function App() {
  const [data, setData] = useState(null);
  fetch("/api/data").then(r => r.json()).then(setData);
  // Fetch runs every render! Infinite loop!
  return <div>{JSON.stringify(data)}</div>;
}`,
    goodCode: `function App() {
  const [data, setData] = useState(null);
  useEffect(() => {
    fetch("/api/data").then(r => r.json()).then(setData);
  }, []); // Runs once on mount
  return <div>{JSON.stringify(data)}</div>;
}`,
    explanation: "Side effects like data fetching must be inside useEffect, not in the component body which runs on every render.",
    triggerKeywords: ["fetch", "api", "data", "request", "http", "get"],
    severity: "critical",
  },
  {
    category: "data-fetching",
    title: "Not handling fetch errors",
    badCode: `useEffect(() => {
  fetch("/api/data")
    .then(r => r.json())
    .then(setData);
  // No error handling! Network failures silently ignored
}, []);`,
    goodCode: `useEffect(() => {
  fetch("/api/data")
    .then(r => {
      if (!r.ok) throw new Error(\`HTTP \${r.status}\`);
      return r.json();
    })
    .then(setData)
    .catch(err => setError(err.message));
}, []);`,
    explanation: "Always handle fetch errors. Network failures and non-OK responses should be caught and displayed to the user.",
    triggerKeywords: ["fetch", "error", "catch", "network", "fail", "handle"],
    severity: "major",
  },
  {
    category: "data-fetching",
    title: "Missing abort controller for cleanup",
    badCode: `useEffect(() => {
  fetch(\`/api/users/\${userId}\`)
    .then(r => r.json())
    .then(setUser);
  // No cleanup! Can set state on unmounted component
}, [userId]);`,
    goodCode: `useEffect(() => {
  const controller = new AbortController();
  fetch(\`/api/users/\${userId}\`, { signal: controller.signal })
    .then(r => r.json())
    .then(setUser)
    .catch(err => {
      if (err.name !== "AbortError") setError(err.message);
    });
  return () => controller.abort();
}, [userId]);`,
    explanation: "Use AbortController to cancel in-flight requests when the component unmounts or dependencies change, preventing state updates on unmounted components.",
    triggerKeywords: ["abort", "cancel", "cleanup", "unmount", "controller", "signal"],
    severity: "major",
  },

  // ─── PERFORMANCE ───
  {
    category: "performance",
    title: "Creating objects/arrays in render (causes child re-renders)",
    badCode: `function Parent() {
  return <Child style={{ color: "red" }} items={[1, 2, 3]} />;
  // New object and array created every render!
}`,
    goodCode: `const style = { color: "red" };
const items = [1, 2, 3];
function Parent() {
  return <Child style={style} items={items} />;
  // Stable references, Child won't re-render unnecessarily
}`,
    explanation: "Creating new objects or arrays inline in JSX creates new references every render, causing child components to re-render even with React.memo.",
    triggerKeywords: ["performance", "memo", "re-render", "inline", "object", "reference"],
    severity: "minor",
  },
  {
    category: "performance",
    title: "Not memoizing expensive computations",
    badCode: `function App({ items }) {
  const sorted = items
    .filter(i => i.active)
    .sort((a, b) => b.score - a.score); // Runs every render!
  return <ul>{sorted.map(i => <li key={i.id}>{i.name}</li>)}</ul>;
}`,
    goodCode: `function App({ items }) {
  const sorted = useMemo(
    () => items.filter(i => i.active).sort((a, b) => b.score - a.score),
    [items]
  ); // Only recomputes when items change
  return <ul>{sorted.map(i => <li key={i.id}>{i.name}</li>)}</ul>;
}`,
    explanation: "Expensive computations like filtering and sorting should be memoized with useMemo to avoid recalculating on every render.",
    triggerKeywords: ["useMemo", "expensive", "sort", "filter", "compute", "optimize", "performance"],
    severity: "minor",
  },
  {
    category: "performance",
    title: "Passing new function reference every render",
    badCode: `function Parent() {
  return <Child onClick={() => console.log("clicked")} />;
  // New function created every render, Child re-renders!
}`,
    goodCode: `function Parent() {
  const handleClick = useCallback(() => {
    console.log("clicked");
  }, []);
  return <Child onClick={handleClick} />;
  // Stable reference with useCallback
}`,
    explanation: "Inline arrow functions create new references on each render. Use useCallback when passing callbacks to memoized child components.",
    triggerKeywords: ["useCallback", "callback", "inline", "function", "prop", "child"],
    severity: "minor",
  },

  // ─── FORMS ───
  {
    category: "forms",
    title: "Uncontrolled to controlled input warning",
    badCode: `function App() {
  const [name, setName] = useState(); // undefined initial value!
  return <input value={name} onChange={e => setName(e.target.value)} />;
  // Warning: changing from uncontrolled to controlled
}`,
    goodCode: `function App() {
  const [name, setName] = useState(""); // Empty string initial value
  return <input value={name} onChange={e => setName(e.target.value)} />;
}`,
    explanation: "Initialize string state with an empty string, not undefined. An undefined value makes the input uncontrolled, and switching to controlled triggers a warning.",
    triggerKeywords: ["input", "controlled", "uncontrolled", "form", "value", "onChange"],
    severity: "major",
  },
  {
    category: "forms",
    title: "Not trimming input values before validation",
    badCode: `function App() {
  const [email, setEmail] = useState("");
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email) alert("Email required"); // "  " passes this check!
    else submitForm(email);
  };
  return <form onSubmit={handleSubmit}>
    <input value={email} onChange={e => setEmail(e.target.value)} />
  </form>;
}`,
    goodCode: `function App() {
  const [email, setEmail] = useState("");
  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) alert("Email required");
    else submitForm(trimmed);
  };
  return <form onSubmit={handleSubmit}>
    <input value={email} onChange={e => setEmail(e.target.value)} />
  </form>;
}`,
    explanation: "Always trim user input before validation. Whitespace-only strings are truthy and pass basic checks but are not valid data.",
    triggerKeywords: ["trim", "validate", "whitespace", "input", "form", "empty"],
    severity: "minor",
  },

  // ─── STYLING ───
  {
    category: "styling",
    title: "Inline style as string instead of object",
    badCode: `return <div style="color: red; font-size: 16px;">Hello</div>;
// Error: style prop expects an object, not a string!`,
    goodCode: `return <div style={{ color: "red", fontSize: "16px" }}>Hello</div>;
// Or better: use className with CSS/Tailwind`,
    explanation: "In JSX, the style prop must be an object with camelCase properties, not a CSS string.",
    triggerKeywords: ["style", "inline", "css", "camelCase"],
    severity: "major",
  },
  {
    category: "styling",
    title: "Using htmlFor instead of for on labels",
    badCode: `<label for="email">Email</label>
<input id="email" />
// 'for' is a reserved word in JavaScript!`,
    goodCode: `<label htmlFor="email">Email</label>
<input id="email" />`,
    explanation: "In JSX, use htmlFor instead of for on label elements because for is a reserved keyword in JavaScript.",
    triggerKeywords: ["label", "for", "htmlFor", "input", "form", "accessibility"],
    severity: "minor",
  },

  // ─── ACCESSIBILITY ───
  {
    category: "accessibility",
    title: "Click handler on non-interactive element without keyboard support",
    badCode: `<div onClick={handleClick}>Click me</div>
// Not focusable, no keyboard support, no role`,
    goodCode: `<button onClick={handleClick}>Click me</button>
// Or if div is needed:
<div role="button" tabIndex={0} onClick={handleClick}
  onKeyDown={e => { if (e.key === "Enter") handleClick(); }}>
  Click me
</div>`,
    explanation: "Click handlers on divs/spans are not accessible. Use semantic elements like button, or add role, tabIndex, and keyboard handlers.",
    triggerKeywords: ["accessibility", "a11y", "click", "div", "button", "keyboard", "role"],
    severity: "major",
  },
  {
    category: "accessibility",
    title: "Missing alt text on images",
    badCode: `<img src="/photo.jpg" />
// Missing alt attribute! Screen readers can't describe it`,
    goodCode: `<img src="/photo.jpg" alt="Team photo at company retreat" />
// Decorative images use empty alt:
<img src="/decoration.svg" alt="" />`,
    explanation: "All images must have an alt attribute for screen readers. Use descriptive text for meaningful images or empty string for decorative ones.",
    triggerKeywords: ["img", "image", "alt", "accessibility", "a11y", "screen reader"],
    severity: "major",
  },
];

class AntiPatternLibraryService extends BaseService {
  private static instance: AntiPatternLibraryService | null = null;
  private patterns: AntiPattern[] = [];

  private constructor() {
    super("AntiPatternLibraryService");
    this.patterns = ANTI_PATTERNS.map((p, i) => ({
      ...p,
      id: `ap-${p.category}-${i}`,
    }));
    this.log(`Loaded ${this.patterns.length} anti-patterns across ${new Set(this.patterns.map(p => p.category)).size} categories`);
  }

  static getInstance(): AntiPatternLibraryService {
    if (!AntiPatternLibraryService.instance) {
      AntiPatternLibraryService.instance = new AntiPatternLibraryService();
    }
    return AntiPatternLibraryService.instance;
  }

  destroy(): void {
    this.patterns = [];
    AntiPatternLibraryService.instance = null;
    this.log("AntiPatternLibraryService destroyed");
  }

  getAntiPatternsForPrompt(prompt: string, maxResults: number = 5): AntiPattern[] {
    const lower = prompt.toLowerCase();
    const tokens = lower.split(/\s+/);

    const scored = this.patterns.map(pattern => {
      let score = 0;
      for (const keyword of pattern.triggerKeywords) {
        const kw = keyword.toLowerCase();
        if (kw.includes(" ")) {
          if (lower.includes(kw)) score += 3;
        } else {
          if (tokens.includes(kw)) score += 2;
          else if (lower.includes(kw)) score += 1;
        }
      }
      return { pattern, score };
    });

    return scored
      .filter(s => s.score > 0)
      .sort((a, b) => {
        const sevDiff = SEVERITY_ORDER[a.pattern.severity] - SEVERITY_ORDER[b.pattern.severity];
        if (sevDiff !== 0) return sevDiff;
        return b.score - a.score;
      })
      .slice(0, maxResults)
      .map(s => s.pattern);
  }

  formatForPrompt(antiPatterns: AntiPattern[]): string {
    if (antiPatterns.length === 0) return "";

    const lines: string[] = [
      "",
      "=== COMMON MISTAKES TO AVOID ===",
      "The following are common mistakes. DO NOT make these errors:",
      "",
    ];

    for (const ap of antiPatterns) {
      lines.push(`--- [${ap.severity.toUpperCase()}] ${ap.title} ---`);
      lines.push(`DON'T do this:`);
      lines.push("```");
      lines.push(ap.badCode);
      lines.push("```");
      lines.push(`DO this instead:`);
      lines.push("```");
      lines.push(ap.goodCode);
      lines.push("```");
      lines.push(`Why: ${ap.explanation}`);
      lines.push("");
    }

    lines.push("=== END COMMON MISTAKES ===");
    return lines.join("\n");
  }

  augmentSystemPrompt(basePrompt: string, userMessage: string): string {
    const relevant = this.getAntiPatternsForPrompt(userMessage);
    if (relevant.length === 0) {
      return basePrompt;
    }

    this.log("Injecting anti-patterns into system prompt", {
      count: relevant.length,
      patterns: relevant.map(p => p.title),
    });

    const section = this.formatForPrompt(relevant);
    return basePrompt + "\n" + section;
  }

  getAllAntiPatterns(): AntiPattern[] {
    return [...this.patterns];
  }

  getAntiPatternsByCategory(category: string): AntiPattern[] {
    return this.patterns.filter(p => p.category === category);
  }
}

export const antiPatternLibraryService = AntiPatternLibraryService.getInstance();
