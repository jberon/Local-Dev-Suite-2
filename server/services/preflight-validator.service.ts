import { BaseService } from "../lib/base-service";
import logger from "../lib/logger";
import { getErrorMessage } from "../lib/errors";
import * as esbuild from "esbuild";
import { fork, type ChildProcess } from "child_process";
import * as path from "path";
import { fileURLToPath } from "url";

export interface PreflightResult {
  passed: boolean;
  errors: PreflightError[];
  warnings: string[];
  durationMs: number;
}

export interface PreflightError {
  type: "bundle" | "import" | "syntax" | "render";
  message: string;
  file?: string;
  line?: number;
  suggestion?: string;
}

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
          type: "bundle",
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
            type: "syntax",
            message: err.text,
            file: err.location?.file,
            line: err.location?.line,
            suggestion: this.getSuggestionForBundleError(err.text),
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
        warnings.push("Bundle check timed out, skipping validation");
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
var require = function(mod) {
  var emptyProxy = new Proxy(function(){return null;}, { get: function(t,k) { if (k === '__esModule') return true; return function(){return null;}; }, apply: function() { return null; } });
  return emptyProxy;
};
`;

    const wrappedCode = `${REACT_SHIM}\ntry {\n${bundledCode}\n} catch (e) { if (e && e.message) { throw e; } }`;
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const workerPath = path.resolve(currentDir, "preflight-worker.cjs");

    try {
      const result = await new Promise<{ success: boolean; error?: string }>((resolve) => {
        const child: ChildProcess = fork(workerPath, [], {
          stdio: ["pipe", "pipe", "pipe", "ipc"],
          timeout: 5000,
          env: {},
        });
        const timer = setTimeout(() => {
          child.kill("SIGKILL");
          resolve({ success: false, error: "Render check timed out (possible infinite loop)" });
        }, 5000);

        child.on("message", (msg: any) => {
          clearTimeout(timer);
          resolve(msg);
          child.kill();
        });
        child.on("error", (err) => {
          clearTimeout(timer);
          resolve({ success: false, error: err.message });
        });
        child.on("exit", (exitCode) => {
          clearTimeout(timer);
          if (exitCode !== 0 && exitCode !== null) {
            resolve({ success: false, error: `Worker exited with code ${exitCode}` });
          }
        });

        child.send({ type: "run", code: wrappedCode });
      });

      if (!result.success && result.error) {
        const msg = result.error;
        if (this.isIgnorableRenderError(msg)) {
          warnings.push(`Non-critical render warning: ${msg}`);
        } else if (msg.includes("timed out")) {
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
    const REACT_STUB = `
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
    const shimmedPackages = new Set(["react", "react-dom", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime"]);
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
          return { contents: REACT_STUB, loader: "js" };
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
          type: "syntax",
          message: match[1].trim(),
          file: fileMatch?.[1],
          line: fileMatch ? parseInt(fileMatch[2]) : undefined,
          suggestion: this.getSuggestionForBundleError(match[1].trim()),
        });
      }
    }

    return errors;
  }

  private getSuggestionForBundleError(msg: string): string {
    if (msg.includes("Could not resolve")) {
      const match = msg.match(/Could not resolve "([^"]+)"/);
      return match
        ? `Module "${match[1]}" could not be resolved. Check the import path.`
        : "An import could not be resolved. Verify import paths.";
    }
    if (msg.includes("Expected")) {
      return "Syntax error in the generated code. Check for missing brackets or semicolons.";
    }
    if (msg.includes("Unexpected")) {
      return "Unexpected token found. Check for syntax issues near the error location.";
    }
    return "Fix the bundling error before preview.";
  }
}

export const preflightValidatorService = new PreflightValidatorService();
