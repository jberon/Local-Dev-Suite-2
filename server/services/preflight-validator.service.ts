import { BaseService } from "../lib/base-service";
import logger from "../lib/logger";
import { getErrorMessage } from "../lib/errors";
import * as esbuild from "esbuild";
import { Worker } from "worker_threads";

export interface PreflightResult {
  passed: boolean;
  errors: PreflightError[];
  warnings: string[];
  durationMs: number;
}

export interface PreflightError {
  type: "bundle" | "render" | "runtime";
  message: string;
  file?: string;
  line?: number;
  suggestion?: string;
}

const BROWSER_API_STUBS = `
var window = typeof window !== 'undefined' ? window : {
  innerWidth: 1024, innerHeight: 768,
  addEventListener: function() {}, removeEventListener: function() {},
  matchMedia: function() { return { matches: false, addListener: function() {}, removeListener: function() {}, addEventListener: function() {}, removeEventListener: function() {} }; },
  getComputedStyle: function() { return {}; },
  scrollTo: function() {}, scrollBy: function() {},
  requestAnimationFrame: function(cb) { return setTimeout(cb, 16); },
  cancelAnimationFrame: function(id) { clearTimeout(id); },
  location: { href: 'http://localhost', pathname: '/', search: '', hash: '', origin: 'http://localhost', host: 'localhost' },
  history: { pushState: function() {}, replaceState: function() {}, back: function() {}, forward: function() {} },
  navigator: { userAgent: 'LocalForge/Preflight', language: 'en-US', onLine: true, clipboard: { writeText: function() { return Promise.resolve(); } } },
  document: typeof document !== 'undefined' ? document : { createElement: function() { return {}; }, getElementById: function() { return null; }, querySelector: function() { return null; }, querySelectorAll: function() { return []; }, body: { appendChild: function() {}, removeChild: function() {} } },
  localStorage: { getItem: function() { return null; }, setItem: function() {}, removeItem: function() {}, clear: function() {} },
  sessionStorage: { getItem: function() { return null; }, setItem: function() {}, removeItem: function() {}, clear: function() {} },
  fetch: function() { return Promise.resolve({ ok: true, json: function() { return Promise.resolve({}); }, text: function() { return Promise.resolve(''); } }); },
  URL: typeof URL !== 'undefined' ? URL : function(u) { return { href: u, pathname: '/', search: '', hash: '' }; },
  setTimeout: typeof setTimeout !== 'undefined' ? setTimeout : function() {},
  clearTimeout: typeof clearTimeout !== 'undefined' ? clearTimeout : function() {},
  setInterval: typeof setInterval !== 'undefined' ? setInterval : function() { return 0; },
  clearInterval: typeof clearInterval !== 'undefined' ? clearInterval : function() {},
  ResizeObserver: function() { return { observe: function() {}, unobserve: function() {}, disconnect: function() {} }; },
  IntersectionObserver: function() { return { observe: function() {}, unobserve: function() {}, disconnect: function() {} }; },
  MutationObserver: function() { return { observe: function() {}, disconnect: function() {} }; },
  CustomEvent: typeof CustomEvent !== 'undefined' ? CustomEvent : function(type) { return { type: type }; },
  dispatchEvent: function() { return true; },
  alert: function() {}, confirm: function() { return true; }, prompt: function() { return ''; }
};
if (typeof globalThis !== 'undefined') {
  if (!globalThis.window) globalThis.window = window;
  if (!globalThis.document) globalThis.document = window.document;
  if (!globalThis.localStorage) globalThis.localStorage = window.localStorage;
  if (!globalThis.sessionStorage) globalThis.sessionStorage = window.sessionStorage;
  if (!globalThis.navigator) globalThis.navigator = window.navigator;
  if (!globalThis.fetch) globalThis.fetch = window.fetch;
  if (!globalThis.ResizeObserver) globalThis.ResizeObserver = window.ResizeObserver;
  if (!globalThis.IntersectionObserver) globalThis.IntersectionObserver = window.IntersectionObserver;
  if (!globalThis.MutationObserver) globalThis.MutationObserver = window.MutationObserver;
  if (!globalThis.requestAnimationFrame) globalThis.requestAnimationFrame = window.requestAnimationFrame;
  if (!globalThis.cancelAnimationFrame) globalThis.cancelAnimationFrame = window.cancelAnimationFrame;
  if (!globalThis.matchMedia) globalThis.matchMedia = window.matchMedia;
}
`;

const REACT_SHIM = `
var React = {
  createElement: function(type, props) {
    if (typeof type === 'function') {
      try { type(props || {}); } catch(e) { if (e && e.message && !e.message.includes('Invalid hook call')) throw e; }
    }
    return { type: type, props: props || {}, children: Array.prototype.slice.call(arguments, 2) };
  },
  Fragment: Symbol('Fragment'),
  useState: function(init) { return [typeof init === 'function' ? init() : init, function() {}]; },
  useEffect: function() {},
  useCallback: function(fn) { return fn; },
  useMemo: function(fn) { return fn(); },
  useRef: function(init) { return { current: init }; },
  useContext: function() { return {}; },
  useReducer: function(reducer, init) { return [init, function() {}]; },
  useLayoutEffect: function() {},
  useId: function() { return 'preflight-id'; },
  useTransition: function() { return [false, function(fn) { fn(); }]; },
  useDeferredValue: function(v) { return v; },
  useSyncExternalStore: function(sub, get) { return get(); },
  createContext: function(def) { return { Provider: function(p) { return p.children; }, Consumer: function() { return null; }, _currentValue: def }; },
  forwardRef: function(fn) { return fn; },
  memo: function(fn) { return fn; },
  lazy: function() { return function() { return null; }; },
  Suspense: function(props) { return props.children; },
  StrictMode: function(props) { return props.children; },
  Children: { map: function(c, fn) { return Array.isArray(c) ? c.map(fn) : c ? [fn(c)] : []; }, forEach: function() {}, count: function(c) { return Array.isArray(c) ? c.length : c ? 1 : 0; }, only: function(c) { return c; }, toArray: function(c) { return Array.isArray(c) ? c : [c]; } },
  cloneElement: function(el) { return el; },
  isValidElement: function() { return true; },
  version: '18.0.0-preflight'
};
var ReactDOM = {
  createRoot: function() { return { render: function() {}, unmount: function() {} }; },
  render: function() {},
  hydrate: function() {},
  createPortal: function(children) { return children; },
  flushSync: function(fn) { fn(); }
};
`;

class PreflightValidatorService extends BaseService {
  private bundleTimeout = 3000;

  constructor() {
    super("PreflightValidatorService");
  }

  async validate(
    code: string,
    files?: Array<{ path: string; content: string }>
  ): Promise<PreflightResult> {
    const start = Date.now();
    const errors: PreflightError[] = [];
    const warnings: string[] = [];

    try {
      const bundleResult = await this.bundleCheck(code, files);
      errors.push(...bundleResult.errors);
      warnings.push(...bundleResult.warnings);

      if (bundleResult.errors.length === 0 && bundleResult.bundledCode) {
        const renderResult = await this.renderCheck(bundleResult.bundledCode);
        errors.push(...renderResult.errors);
        warnings.push(...renderResult.warnings);
      }
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      if (!msg.includes("timeout") && !msg.includes("cancelled")) {
        errors.push({
          type: "runtime",
          message: `Preflight check error: ${msg}`,
          suggestion: "The code may have issues that prevented validation",
        });
      }
    }

    const durationMs = Date.now() - start;
    const passed = errors.length === 0;

    if (passed) {
      this.log("Preflight passed", { durationMs, warningCount: warnings.length });
    } else {
      this.log("Preflight failed", { durationMs, errorCount: errors.length });
    }

    return { passed, errors, warnings, durationMs };
  }

  private async bundleCheck(
    code: string,
    files?: Array<{ path: string; content: string }>
  ): Promise<{ errors: PreflightError[]; warnings: string[]; bundledCode: string | null }> {
    const errors: PreflightError[] = [];
    const warnings: string[] = [];

    const virtualFiles = new Map<string, string>();

    if (files && files.length > 0) {
      for (const f of files) {
        virtualFiles.set(f.path, f.content);
      }
    } else {
      virtualFiles.set("src/App.tsx", code);
    }

    const entryPath = this.findEntry(virtualFiles);
    if (!entryPath) {
      errors.push({
        type: "bundle",
        message: "No entry file found (expected src/App.tsx or similar)",
        suggestion: "Ensure the code has a main App component file",
      });
      return { errors, warnings, bundledCode: null };
    }

    try {
      const result = await Promise.race([
        esbuild.build({
          entryPoints: [entryPath],
          bundle: true,
          write: false,
          format: "iife",
          target: "es2020",
          jsx: "transform",
          jsxFactory: "React.createElement",
          jsxFragment: "React.Fragment",
          platform: "browser",
          logLevel: "silent",
          plugins: [
            this.createEntryPlugin(virtualFiles),
            this.createExternalPlugin(),
          ],
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Bundle timeout")), this.bundleTimeout)
        ),
      ]);

      if (result.errors && result.errors.length > 0) {
        for (const err of result.errors) {
          errors.push({
            type: "bundle",
            message: err.text,
            file: err.location?.file,
            line: err.location?.line,
            suggestion: "Fix the bundling error before preview",
          });
        }
      }

      if (result.warnings) {
        for (const w of result.warnings) {
          warnings.push(w.text);
        }
      }

      const bundledCode =
        result.outputFiles && result.outputFiles.length > 0
          ? result.outputFiles[0].text
          : null;

      return { errors, warnings, bundledCode };
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      if (msg === "Bundle timeout") {
        warnings.push("Bundle check timed out, skipping render validation");
        return { errors, warnings, bundledCode: null };
      }

      const esbuildErrors = this.parseEsbuildError(msg);
      if (esbuildErrors.length > 0) {
        errors.push(...esbuildErrors);
      } else {
        errors.push({
          type: "bundle",
          message: msg,
          suggestion: "Check for syntax errors or missing imports",
        });
      }

      return { errors, warnings, bundledCode: null };
    }
  }

  private async renderCheck(bundledCode: string): Promise<{ errors: PreflightError[]; warnings: string[] }> {
    const errors: PreflightError[] = [];
    const warnings: string[] = [];

    const workerScript = `
const { parentPort } = require('worker_threads');
const vm = require('vm');

const code = ${JSON.stringify(`
${BROWSER_API_STUBS}
${REACT_SHIM}
var require = function(mod) {
  var emptyProxy = new Proxy(function(){return null;}, { get: function(t,k) { if (k === '__esModule') return true; return function(){return null;}; }, apply: function() { return null; } });
  return emptyProxy;
};
try {
  ${bundledCode}
} catch (e) {
  if (e && e.message) {
    throw e;
  }
}
`)};

const sandbox = {
  console: { log(){}, warn(){}, error(){}, info(){}, debug(){} },
  setTimeout: function(fn) { try { fn(); } catch(e) {} return 0; },
  clearTimeout: function() {},
  setInterval: function() { return 0; },
  clearInterval: function() {},
  Promise, Array, Object, Map, Set, WeakMap, WeakSet,
  Symbol, Proxy, Reflect, JSON, Math, Date, RegExp,
  Error, TypeError, RangeError, SyntaxError, URIError,
  parseInt, parseFloat, isNaN, isFinite,
  encodeURIComponent, decodeURIComponent, encodeURI, decodeURI,
  String, Number, Boolean,
  Uint8Array, Int32Array, Float64Array, ArrayBuffer,
};

try {
  const ctx = vm.createContext(sandbox);
  vm.runInContext(code, ctx, { timeout: 2000, filename: 'preflight-render.js' });
  parentPort.postMessage({ success: true });
} catch (err) {
  parentPort.postMessage({ success: false, error: err && err.message ? err.message : String(err) });
}
`;

    try {
      const result = await new Promise<{ success: boolean; error?: string }>((resolve, reject) => {
        const worker = new Worker(workerScript, { eval: true, resourceLimits: { maxOldGenerationSizeMb: 64, maxYoungGenerationSizeMb: 16 } });
        const timer = setTimeout(() => {
          worker.terminate();
          resolve({ success: false, error: "Worker timed out (possible infinite loop)" });
        }, 2500);

        worker.on("message", (msg) => {
          clearTimeout(timer);
          resolve(msg);
          worker.terminate();
        });
        worker.on("error", (err) => {
          clearTimeout(timer);
          resolve({ success: false, error: err.message });
          worker.terminate();
        });
        worker.on("exit", (code) => {
          clearTimeout(timer);
          if (code !== 0) {
            resolve({ success: false, error: `Worker exited with code ${code}` });
          }
        });
      });

      if (!result.success && result.error) {
        const msg = result.error;
        if (this.isIgnorableRenderError(msg)) {
          warnings.push(`Non-critical render warning: ${msg}`);
        } else if (msg.includes("timed out") || msg.includes("Worker timed out")) {
          warnings.push("Render check timed out (possible infinite loop)");
        } else {
          errors.push({
            type: "render",
            message: msg,
            suggestion: this.getSuggestionForRenderError(msg),
          });
        }
      }
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      warnings.push(`Render check skipped: ${msg}`);
    }

    return { errors, warnings };
  }

  private createEntryPlugin(
    virtualFiles: Map<string, string>
  ): esbuild.Plugin {
    return {
      name: "virtual-files",
      setup(build) {
        const resolveInVirtual = (importPath: string, importerPath: string) => {
          const dir = importerPath
            ? importerPath.substring(0, importerPath.lastIndexOf("/") + 1)
            : "";
          const candidates = [
            dir + importPath,
            dir + importPath + ".tsx",
            dir + importPath + ".ts",
            dir + importPath + ".jsx",
            dir + importPath + ".js",
            dir + importPath + "/index.tsx",
            dir + importPath + "/index.ts",
          ];

          for (const candidate of candidates) {
            const normalized = candidate
              .split("/")
              .reduce((parts: string[], part) => {
                if (part === "..") parts.pop();
                else if (part !== ".") parts.push(part);
                return parts;
              }, [])
              .join("/");

            if (virtualFiles.has(normalized)) {
              return { path: normalized, namespace: "virtual" };
            }
          }
          return undefined;
        };

        build.onResolve({ filter: /.*/ }, (args) => {
          if (args.kind === "entry-point" && virtualFiles.has(args.path)) {
            return { path: args.path, namespace: "virtual" };
          }
          if (args.path.startsWith(".")) {
            return resolveInVirtual(args.path, args.importer);
          }
          return undefined;
        });

        build.onLoad({ filter: /.*/, namespace: "virtual" }, (args) => {
          const content = virtualFiles.get(args.path);
          if (content !== undefined) {
            const ext = args.path.split(".").pop() || "tsx";
            const loaderMap: Record<string, esbuild.Loader> = {
              tsx: "tsx",
              ts: "ts",
              jsx: "jsx",
              js: "js",
              json: "json",
              css: "css",
            };
            return {
              contents: content,
              loader: loaderMap[ext] || "tsx",
            };
          }
          return undefined;
        });
      },
    };
  }

  private createExternalPlugin(): esbuild.Plugin {
    const shimmedPackages = new Set(["react", "react-dom", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime"]);
    const PACKAGE_SHIM = `
export default {};
export const useState = function(init) { return [typeof init === 'function' ? init() : init, function() {}]; };
export const useEffect = function() {};
export const useCallback = function(fn) { return fn; };
export const useMemo = function(fn) { return fn(); };
export const useRef = function(init) { return { current: init }; };
export const useContext = function() { return {}; };
export const useReducer = function(r, init) { return [init, function() {}]; };
export const useLayoutEffect = function() {};
export const useId = function() { return 'id'; };
export const memo = function(fn) { return fn; };
export const forwardRef = function(fn) { return fn; };
export const createContext = function(d) { return { Provider: function(p) { return p.children; }, Consumer: function() { return null; }, _currentValue: d }; };
export const Fragment = Symbol('Fragment');
export const Suspense = function(p) { return p.children; };
export const StrictMode = function(p) { return p.children; };
export const lazy = function() { return function() { return null; }; };
export const createElement = function(type, props) {
  if (typeof type === 'function') { try { type(props || {}); } catch(e) {} }
  return { type, props: props || {}, children: Array.prototype.slice.call(arguments, 2) };
};
export const cloneElement = function(el) { return el; };
export const isValidElement = function() { return true; };
export const Children = { map: function(c, fn) { return Array.isArray(c) ? c.map(fn) : c ? [fn(c)] : []; }, forEach: function() {}, count: function(c) { return Array.isArray(c) ? c.length : c ? 1 : 0; } };
export const createRoot = function() { return { render: function() {}, unmount: function() {} }; };
export const render = function() {};
export const createPortal = function(c) { return c; };
export const flushSync = function(fn) { fn(); };
export const jsx = createElement;
export const jsxs = createElement;
export const jsxDEV = createElement;
`;
    return {
      name: "external-packages",
      setup(build) {
        build.onResolve({ filter: /^[^./]/ }, (args) => {
          if (shimmedPackages.has(args.path)) {
            return { path: args.path, namespace: "shim" };
          }
          return { path: args.path, external: true };
        });

        build.onLoad({ filter: /.*/, namespace: "shim" }, () => {
          return { contents: PACKAGE_SHIM, loader: "js" };
        });
      },
    };
  }

  private findEntry(files: Map<string, string>): string | null {
    const priorities = [
      "src/App.tsx",
      "src/App.ts",
      "src/App.jsx",
      "src/App.js",
      "src/index.tsx",
      "src/index.ts",
      "App.tsx",
      "App.jsx",
      "index.tsx",
      "index.ts",
    ];

    for (const p of priorities) {
      if (files.has(p)) return p;
    }

    for (const [path] of files) {
      if (/\.(tsx|ts|jsx|js)$/.test(path)) return path;
    }

    return null;
  }

  private parseEsbuildError(msg: string): PreflightError[] {
    const errors: PreflightError[] = [];
    const lines = msg.split("\n");

    for (const line of lines) {
      const match = line.match(/ERROR:\s*(.+?)(?:\s*\[.*\])?$/);
      if (match) {
        const fileMatch = line.match(/(\S+):(\d+):(\d+)/);
        errors.push({
          type: "bundle",
          message: match[1].trim(),
          file: fileMatch?.[1],
          line: fileMatch ? parseInt(fileMatch[2]) : undefined,
          suggestion: "Fix the error in the generated code",
        });
      }
    }

    return errors;
  }

  private isIgnorableRenderError(msg: string): boolean {
    const ignorable = [
      "Invalid hook call",
      "Hooks can only be called",
      "ResizeObserver",
      "IntersectionObserver",
      "matchMedia",
      "before initialization",
    ];
    return ignorable.some((pattern) => msg.includes(pattern));
  }

  private getSuggestionForRenderError(msg: string): string {
    if (msg.includes("is not defined")) {
      const match = msg.match(/(\w+) is not defined/);
      return match
        ? `"${match[1]}" is referenced but not defined. Check imports or variable declarations.`
        : "A variable or function is referenced but not defined.";
    }
    if (msg.includes("Cannot read properties")) {
      return "A null/undefined value is being accessed. Add null checks or default values.";
    }
    if (msg.includes("is not a constructor")) {
      return "Something is being called as a constructor but isn't one. Check component names.";
    }
    if (msg.includes("Maximum call stack")) {
      return "Infinite recursion detected. Check for circular component rendering.";
    }
    return "Review the error message and fix the runtime issue.";
  }
}

export const preflightValidatorService = new PreflightValidatorService();
