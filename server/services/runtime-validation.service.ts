import { BaseService } from "../lib/base-service";
import logger from "../lib/logger";

interface RuntimeIssue {
  type: "error" | "warning" | "info";
  category: "state-bug" | "event-bug" | "render-bug" | "hook-bug" | "logic-bug" | "api-bug" | "ux-bug";
  message: string;
  suggestion: string;
  lineHint?: string;
}

interface RuntimeValidationResult {
  passed: boolean;
  issues: RuntimeIssue[];
  score: number;
  summary: string;
}

interface ClientValidationScript {
  script: string;
  checks: string[];
}

class RuntimeValidationService extends BaseService {
  private static instance: RuntimeValidationService;

  private constructor() {
    super("RuntimeValidationService");
  }

  static getInstance(): RuntimeValidationService {
    if (!RuntimeValidationService.instance) {
      RuntimeValidationService.instance = new RuntimeValidationService();
    }
    return RuntimeValidationService.instance;
  }

  destroy(): void {
    this.log("RuntimeValidationService destroyed");
  }

  validateRuntime(code: string): RuntimeValidationResult {
    const allIssues: RuntimeIssue[] = [
      ...this.checkStateConsistency(code),
      ...this.checkEventHandlerWiring(code),
      ...this.checkRenderLogic(code),
      ...this.checkHookUsage(code),
      ...this.checkDataFlow(code),
      ...this.checkUXCompleteness(code),
    ];

    let score = 100;
    let hasErrors = false;
    for (const issue of allIssues) {
      if (issue.type === "error") {
        score -= 10;
        hasErrors = true;
      } else if (issue.type === "warning") {
        score -= 5;
      } else {
        score -= 2;
      }
    }
    score = Math.max(0, Math.min(100, score));

    const passed = score >= 60 && !hasErrors;

    const summary = allIssues.length === 0
      ? "No runtime issues detected. Code looks functionally correct."
      : `Found ${allIssues.length} runtime issue(s). Score: ${score}/100. ${hasErrors ? "Errors must be fixed." : "Warnings should be reviewed."}`;

    this.log("Runtime validation completed", {
      score,
      passed,
      issueCount: allIssues.length,
      errors: allIssues.filter(i => i.type === "error").length,
      warnings: allIssues.filter(i => i.type === "warning").length,
    });

    return { passed, issues: allIssues, score, summary };
  }

  private checkStateConsistency(code: string): RuntimeIssue[] {
    const issues: RuntimeIssue[] = [];

    const useStatePattern = /const\s+\[(\w+),\s*(\w+)\]\s*=\s*useState/g;
    let match: RegExpExecArray | null;
    const stateVars: Array<{ value: string; setter: string; line: string }> = [];

    while ((match = useStatePattern.exec(code)) !== null) {
      stateVars.push({
        value: match[1],
        setter: match[2],
        line: match[0],
      });
    }

    for (const { value, setter, line } of stateVars) {
      const setterUsages = code.match(new RegExp(`\\b${setter}\\s*\\(`, "g"));
      const valueUsages = code.match(new RegExp(`\\b${value}\\b`, "g"));
      const valueCount = valueUsages ? valueUsages.length : 0;

      if (setterUsages && setterUsages.length > 0 && valueCount <= 1) {
        issues.push({
          type: "warning",
          category: "state-bug",
          message: `State setter '${setter}' is called but '${value}' is never read. This is dead state.`,
          suggestion: `Remove the useState for '${value}' if it's not needed, or use '${value}' in your JSX/logic.`,
          lineHint: line,
        });
      }

      if (valueCount > 1 && (!setterUsages || setterUsages.length === 0)) {
        issues.push({
          type: "info",
          category: "state-bug",
          message: `'${value}' is used but '${setter}' is never called. This state is static.`,
          suggestion: `Consider using a regular const instead of useState for '${value}'.`,
          lineHint: line,
        });
      }
    }

    const relatedStatePatterns = [
      /const\s+\[\w*[Nn]ame\w*,/,
      /const\s+\[\w*[Ee]mail\w*,/,
      /const\s+\[\w*[Pp]hone\w*,/,
      /const\s+\[\w*[Aa]ddress\w*,/,
    ];
    const relatedCount = relatedStatePatterns.filter(p => p.test(code)).length;
    if (relatedCount >= 3) {
      issues.push({
        type: "info",
        category: "state-bug",
        message: "Multiple related useState declarations detected (name, email, phone, etc.).",
        suggestion: "Consider consolidating related state into a single useState with an object, e.g., useState({ name: '', email: '', phone: '' }).",
      });
    }

    for (const { setter, line } of stateVars) {
      const renderBodySetStatePattern = new RegExp(
        `(?:function\\s+\\w+|const\\s+\\w+\\s*=\\s*(?:\\([^)]*\\)\\s*=>|function))` +
        `[\\s\\S]*?(?:return\\s*\\(|return\\s*<)`,
        "g"
      );
      const fnMatch = renderBodySetStatePattern.exec(code);
      if (fnMatch) {
        const fnBody = code.slice(fnMatch.index, code.indexOf("return", fnMatch.index));
        const directSetState = new RegExp(
          `^\\s*${setter}\\s*\\(`,
          "m"
        );
        const insideHandler = new RegExp(
          `(?:const|function|let|var)\\s+\\w+\\s*=?\\s*(?:useCallback\\s*\\(\\s*)?(?:\\([^)]*\\)\\s*=>|function\\s*\\()` +
          `[\\s\\S]*?${setter}\\s*\\(`,
          "g"
        );
        const insideEffect = new RegExp(
          `useEffect\\s*\\([\\s\\S]*?${setter}\\s*\\(`,
          "g"
        );
        const insideCallback = new RegExp(
          `useCallback\\s*\\([\\s\\S]*?${setter}\\s*\\(`,
          "g"
        );
        const insideMemo = new RegExp(
          `useMemo\\s*\\([\\s\\S]*?${setter}\\s*\\(`,
          "g"
        );

        if (directSetState.test(fnBody) && !insideHandler.test(fnBody) && !insideEffect.test(fnBody) && !insideCallback.test(fnBody) && !insideMemo.test(fnBody)) {
          issues.push({
            type: "error",
            category: "state-bug",
            message: `'${setter}' appears to be called directly in the render body, outside an event handler or useEffect.`,
            suggestion: "Move the setState call inside a useEffect or event handler to avoid infinite re-renders.",
            lineHint: line,
          });
        }
      }
    }

    return issues;
  }

  private checkEventHandlerWiring(code: string): RuntimeIssue[] {
    const issues: RuntimeIssue[] = [];

    const eventPropPattern = /(?:onClick|onChange|onSubmit|onBlur|onFocus|onKeyDown|onKeyUp|onMouseEnter|onMouseLeave)\s*=\s*\{(\w+)\}/g;
    let match: RegExpExecArray | null;

    while ((match = eventPropPattern.exec(code)) !== null) {
      const handlerName = match[1];
      const fnDefPattern = new RegExp(
        `(?:const|let|var|function)\\s+${handlerName}\\b|${handlerName}\\s*[:=]\\s*(?:\\(|function)`,
        "g"
      );
      if (!fnDefPattern.test(code)) {
        issues.push({
          type: "error",
          category: "event-bug",
          message: `Event handler '${handlerName}' is referenced but never defined in the code.`,
          suggestion: `Define the function '${handlerName}' or fix the reference.`,
          lineHint: match[0],
        });
      }
    }

    const handlerDefPattern = /(?:const|function)\s+(handle\w+)\s*(?:=|\()/g;
    while ((match = handlerDefPattern.exec(code)) !== null) {
      const handlerName = match[1];
      const jsxRefPattern = new RegExp(
        `(?:on\\w+)\\s*=\\s*\\{[^}]*${handlerName}[^}]*\\}`,
        "g"
      );
      const callPattern = new RegExp(`\\b${handlerName}\\s*\\(`, "g");
      const allUsages = (code.match(jsxRefPattern) || []).length + (code.match(callPattern) || []).length;
      const defCount = (code.match(new RegExp(`(?:const|function)\\s+${handlerName}\\b`, "g")) || []).length;
      if (allUsages <= defCount) {
        issues.push({
          type: "warning",
          category: "event-bug",
          message: `Event handler '${handlerName}' is defined but never referenced in JSX or called.`,
          suggestion: `Wire '${handlerName}' to an event prop like onClick={${handlerName}} or remove it.`,
          lineHint: match[0],
        });
      }
    }

    const immediateCallPattern = /(?:onClick|onChange|onSubmit)\s*=\s*\{(\w+)\(\)\}/g;
    while ((match = immediateCallPattern.exec(code)) !== null) {
      issues.push({
        type: "error",
        category: "event-bug",
        message: `'${match[1]}()' is called immediately in JSX props instead of passed as reference.`,
        suggestion: `Use onClick={${match[1]}} instead of onClick={${match[1]}()}, or wrap in arrow function: onClick={() => ${match[1]}()}.`,
        lineHint: match[0],
      });
    }

    const hasForm = /<form[\s>]/i.test(code);
    const hasOnSubmit = /onSubmit\s*=\s*\{/i.test(code);
    if (hasForm && !hasOnSubmit) {
      issues.push({
        type: "warning",
        category: "event-bug",
        message: "Form element found without an onSubmit handler.",
        suggestion: "Add an onSubmit handler to the form to handle form submission properly.",
        lineHint: "<form",
      });
    }

    return issues;
  }

  private checkRenderLogic(code: string): RuntimeIssue[] {
    const issues: RuntimeIssue[] = [];

    const falsyAndPattern = /\{(\w+)\s*&&\s*</g;
    let match: RegExpExecArray | null;
    while ((match = falsyAndPattern.exec(code)) !== null) {
      const varName = match[1];
      const isNumeric = /count|length|size|num|total|index|amount|quantity/i.test(varName);
      if (isNumeric) {
        issues.push({
          type: "warning",
          category: "render-bug",
          message: `Conditional rendering '{${varName} && <...>}' may render "0" if ${varName} is 0.`,
          suggestion: `Use '{${varName} > 0 && <...>}' or '{Boolean(${varName}) && <...>}' instead.`,
          lineHint: match[0],
        });
      }
    }

    const mapWithoutReturn = /\.map\s*\(\s*(?:\([^)]*\)|[^=]*)\s*=>\s*\{(?![^}]*\breturn\b)[^}]*\}\s*\)/g;
    while ((match = mapWithoutReturn.exec(code)) !== null) {
      const snippet = match[0].substring(0, 80);
      issues.push({
        type: "error",
        category: "render-bug",
        message: ".map() callback uses block body '{}' without a return statement.",
        suggestion: "Add a 'return' statement inside the .map() callback, or use parentheses for implicit return: .map((item) => (<div>...</div>)).",
        lineHint: snippet,
      });
    }

    const jsxVarPattern = /\{(\w+)\}/g;
    const declaredVars = new Set<string>();
    const varDeclPattern = /(?:const|let|var|function)\s+(\w+)/g;
    let varMatch: RegExpExecArray | null;
    while ((varMatch = varDeclPattern.exec(code)) !== null) {
      declaredVars.add(varMatch[1]);
    }
    const paramPattern = /(?:\(([^)]+)\)|(\w+))\s*=>/g;
    while ((varMatch = paramPattern.exec(code)) !== null) {
      const params = (varMatch[1] || varMatch[2] || "").split(",");
      for (const p of params) {
        const clean = p.trim().replace(/[{}\[\]:?=].*/, "").trim();
        if (clean) declaredVars.add(clean);
      }
    }
    const fnParamPattern = /function\s+\w*\s*\(([^)]*)\)/g;
    while ((varMatch = fnParamPattern.exec(code)) !== null) {
      const params = varMatch[1].split(",");
      for (const p of params) {
        const clean = p.trim().replace(/[{}\[\]:?=].*/, "").trim();
        if (clean) declaredVars.add(clean);
      }
    }
    const useStatePattern = /const\s+\[(\w+),\s*(\w+)\]\s*=/g;
    while ((varMatch = useStatePattern.exec(code)) !== null) {
      declaredVars.add(varMatch[1]);
      declaredVars.add(varMatch[2]);
    }
    const builtins = new Set([
      "true", "false", "null", "undefined", "NaN", "Infinity",
      "Math", "Date", "JSON", "console", "window", "document",
      "Array", "Object", "String", "Number", "Boolean", "Error",
      "Promise", "Map", "Set", "Symbol", "RegExp", "parseInt", "parseFloat",
      "React", "ReactDOM", "Fragment", "useState", "useEffect", "useCallback",
      "useMemo", "useRef", "useContext", "useReducer",
    ]);

    const jsxContentPattern = />\s*\{(\w+)\}\s*</g;
    while ((match = jsxContentPattern.exec(code)) !== null) {
      const varName = match[1];
      if (!declaredVars.has(varName) && !builtins.has(varName)) {
        issues.push({
          type: "error",
          category: "render-bug",
          message: `Variable '${varName}' is used in JSX but was never declared.`,
          suggestion: `Declare '${varName}' with const/let or pass it as a prop.`,
          lineHint: match[0],
        });
      }
    }

    const rawObjectPattern = /\{(\w+)\}\s*(?:<\/|$)/g;
    while ((match = rawObjectPattern.exec(code)) !== null) {
      const varName = match[1];
      const isObjectLike = /data|result|response|obj|item|user|config|settings|state|error/i.test(varName);
      if (isObjectLike && declaredVars.has(varName)) {
        issues.push({
          type: "warning",
          category: "render-bug",
          message: `'{${varName}}' may render as '[object Object]' if '${varName}' is an object.`,
          suggestion: `Access a specific property like '{${varName}.name}' or use JSON.stringify(${varName}).`,
          lineHint: match[0],
        });
      }
    }

    return issues;
  }

  private checkHookUsage(code: string): RuntimeIssue[] {
    const issues: RuntimeIssue[] = [];

    const useEffectNoDepsPattern = /useEffect\s*\(\s*(?:\(\)\s*=>|function)\s*\{[^}]*\}\s*\)\s*;/g;
    let match: RegExpExecArray | null;
    while ((match = useEffectNoDepsPattern.exec(code)) !== null) {
      const snippet = match[0];
      const hasDepsArray = /\}\s*,\s*\[/.test(snippet);
      if (!hasDepsArray) {
        issues.push({
          type: "warning",
          category: "hook-bug",
          message: "useEffect without a dependency array will run on every render.",
          suggestion: "Add a dependency array: useEffect(() => { ... }, []) for mount-only, or useEffect(() => { ... }, [dep1, dep2]).",
          lineHint: snippet.substring(0, 60),
        });
      }
    }

    const effectWithDepsPattern = /useEffect\s*\(\s*(?:\(\)\s*=>|function)\s*\{([\s\S]*?)\}\s*,\s*\[([^\]]*)\]\s*\)/g;
    while ((match = effectWithDepsPattern.exec(code)) !== null) {
      const effectBody = match[1];
      const deps = match[2];
      const depNames = deps.split(",").map(d => d.trim()).filter(Boolean);

      for (const dep of depNames) {
        const setterName = "set" + dep.charAt(0).toUpperCase() + dep.slice(1);
        if (effectBody.includes(setterName + "(")) {
          issues.push({
            type: "error",
            category: "hook-bug",
            message: `useEffect sets '${dep}' (via ${setterName}) which is in its own dependency array. This causes an infinite loop.`,
            suggestion: `Remove '${dep}' from the dependency array or restructure the logic to avoid setting it inside this effect.`,
            lineHint: `useEffect(..., [${deps}])`,
          });
        }
      }
    }

    const conditionalHookPattern = /(?:if\s*\([^)]*\)|for\s*\([^)]*\)|while\s*\([^)]*\))\s*\{[^}]*\b(use(?:State|Effect|Callback|Memo|Ref|Context|Reducer))\s*\(/g;
    while ((match = conditionalHookPattern.exec(code)) !== null) {
      issues.push({
        type: "error",
        category: "hook-bug",
        message: `Hook '${match[1]}' is called conditionally inside an if/for/while block.`,
        suggestion: "Hooks must be called at the top level of a component. Move this hook call outside the conditional block.",
        lineHint: match[0].substring(0, 80),
      });
    }

    const memoEmptyDepsPattern = /(useCallback|useMemo)\s*\(\s*(?:\([^)]*\)\s*=>|function\s*\([^)]*\))\s*\{?([\s\S]*?)\}?\s*,\s*\[\s*\]\s*\)/g;
    while ((match = memoEmptyDepsPattern.exec(code)) !== null) {
      const hookName = match[1];
      const body = match[2];
      const stateRefs = body.match(/\b(?:set\w+|use\w+)\b/g) || [];
      const useStatePattern = /const\s+\[(\w+),/g;
      let stateMatch: RegExpExecArray | null;
      const stateNames: string[] = [];
      while ((stateMatch = useStatePattern.exec(code)) !== null) {
        stateNames.push(stateMatch[1]);
      }
      const refsState = stateNames.filter(s => body.includes(s));
      if (refsState.length > 0) {
        issues.push({
          type: "warning",
          category: "hook-bug",
          message: `${hookName} has an empty dependency array but references state variable(s): ${refsState.join(", ")}.`,
          suggestion: `Add the referenced state to the dependency array: ${hookName}(..., [${refsState.join(", ")}]).`,
          lineHint: match[0].substring(0, 60),
        });
      }
    }

    return issues;
  }

  private checkDataFlow(code: string): RuntimeIssue[] {
    const issues: RuntimeIssue[] = [];

    const fetchPattern = /fetch\s*\(/g;
    let match: RegExpExecArray | null;
    while ((match = fetchPattern.exec(code)) !== null) {
      const surroundingStart = Math.max(0, match.index - 200);
      const surroundingEnd = Math.min(code.length, match.index + 200);
      const surrounding = code.slice(surroundingStart, surroundingEnd);
      const hasTryCatch = /try\s*\{/.test(surrounding);
      const hasCatch = /\.catch\s*\(/.test(surrounding);
      if (!hasTryCatch && !hasCatch) {
        issues.push({
          type: "warning",
          category: "api-bug",
          message: "fetch() call without error handling (no try/catch or .catch()).",
          suggestion: "Wrap the fetch call in a try/catch block or add a .catch() handler.",
          lineHint: "fetch(",
        });
      }
    }

    const jsonParsePattern = /JSON\.parse\s*\(/g;
    while ((match = jsonParsePattern.exec(code)) !== null) {
      const surroundingStart = Math.max(0, match.index - 200);
      const surroundingEnd = Math.min(code.length, match.index + 200);
      const surrounding = code.slice(surroundingStart, surroundingEnd);
      if (!/try\s*\{/.test(surrounding)) {
        issues.push({
          type: "warning",
          category: "api-bug",
          message: "JSON.parse() called without try/catch. This will throw on invalid JSON.",
          suggestion: "Wrap JSON.parse() in a try/catch block to handle malformed JSON gracefully.",
          lineHint: "JSON.parse(",
        });
      }
    }

    const dataStatePattern = /const\s+\[(\w*(?:data|items|results|users|posts|list)\w*)\s*,/gi;
    while ((match = dataStatePattern.exec(code)) !== null) {
      const dataVar = match[1];
      const arrayMethodPattern = new RegExp(`${dataVar}\\.(?:map|filter|reduce|forEach|find|some|every)\\s*\\(`, "g");
      const nullCheckPattern = new RegExp(`${dataVar}\\s*(?:&&|\\?\\.|!==?\\s*(?:null|undefined)|\\|\\|)`, "g");
      const hasArrayMethods = arrayMethodPattern.test(code);
      const hasNullCheck = nullCheckPattern.test(code);
      if (hasArrayMethods && !hasNullCheck) {
        issues.push({
          type: "warning",
          category: "api-bug",
          message: `'${dataVar}' is used with array methods but has no null/undefined check.`,
          suggestion: `Add a check like '${dataVar}?.map(...)' or '${dataVar} && ${dataVar}.map(...)' to handle loading/error states.`,
          lineHint: dataVar,
        });
      }
    }

    return issues;
  }

  private checkUXCompleteness(code: string): RuntimeIssue[] {
    const issues: RuntimeIssue[] = [];

    const hasForm = /<form[\s>]/i.test(code);
    const hasInput = /<input[\s>]/i.test(code) || /<Input[\s>]/i.test(code);
    if (hasForm && hasInput) {
      const hasValidation = /required|pattern=|minLength|maxLength|validate|\.test\(|formState\.errors|yup|zod|validator/i.test(code);
      if (!hasValidation) {
        issues.push({
          type: "info",
          category: "ux-bug",
          message: "Form with inputs but no visible validation logic.",
          suggestion: "Add form validation using required attributes, pattern matching, or a validation library.",
        });
      }
    }

    const hasMap = /\.map\s*\(/g.test(code);
    if (hasMap) {
      const hasEmptyState = /\.length\s*(?:===?\s*0|<\s*1|!)|no\s+\w+\s+(?:found|available|yet)|empty|nothing/i.test(code);
      if (!hasEmptyState) {
        issues.push({
          type: "info",
          category: "ux-bug",
          message: "List rendering without empty state handling.",
          suggestion: "Add a check for empty arrays: {items.length === 0 ? <p>No items found</p> : items.map(...)}.",
        });
      }
    }

    const hasAsync = /async\s+|\.then\s*\(|await\s+|fetch\s*\(/g.test(code);
    if (hasAsync) {
      const hasLoadingState = /loading|isLoading|pending|spinner|skeleton|Loading\.\.\.|Fetching|Please wait/i.test(code);
      if (!hasLoadingState) {
        issues.push({
          type: "info",
          category: "ux-bug",
          message: "Async operations detected without loading indicators.",
          suggestion: "Add a loading state: const [loading, setLoading] = useState(false) and show a spinner or 'Loading...' text.",
        });
      }
    }

    const buttonPattern = /<button[^>]*type\s*=\s*["']submit["'][^>]*>/gi;
    let match: RegExpExecArray | null;
    while ((match = buttonPattern.exec(code)) !== null) {
      const buttonTag = match[0];
      const hasDisabled = /disabled/i.test(buttonTag);
      if (!hasDisabled && hasAsync) {
        issues.push({
          type: "info",
          category: "ux-bug",
          message: "Submit button without disabled state during async operations.",
          suggestion: "Add disabled={loading} to the submit button to prevent double submissions.",
          lineHint: buttonTag,
        });
      }
    }

    const clickablePattern = /<(?:div|span|li|tr|td|p)\s+[^>]*onClick/gi;
    while ((match = clickablePattern.exec(code)) !== null) {
      const elementSnippet = match[0];
      const surroundingEnd = Math.min(code.length, match.index + 200);
      const surrounding = code.slice(match.index, surroundingEnd);
      const hasCursorPointer = /cursor[-:]?\s*pointer|cursor-pointer|clickable/i.test(surrounding);
      if (!hasCursorPointer) {
        issues.push({
          type: "info",
          category: "ux-bug",
          message: "Clickable element (non-button) without cursor: pointer style.",
          suggestion: "Add 'cursor-pointer' class or 'style={{ cursor: \"pointer\" }}' to indicate the element is clickable.",
          lineHint: elementSnippet.substring(0, 60),
        });
      }
    }

    return issues;
  }

  generateClientValidationScript(code: string): ClientValidationScript {
    const checks: string[] = [
      "root-has-children",
      "unhandled-errors",
      "error-boundary-check",
      "console-error-monitor",
    ];

    const script = `
(function() {
  var __rvResults = {
    rootRendered: false,
    errors: [],
    consoleErrors: [],
    hasErrorBoundary: false,
    timestamp: Date.now()
  };

  var __origConsoleError = console.error;
  console.error = function() {
    var args = Array.prototype.slice.call(arguments);
    var msg = args.map(function(a) {
      return typeof a === 'string' ? a : (a && a.message ? a.message : String(a));
    }).join(' ');
    __rvResults.consoleErrors.push(msg);
    if (__rvResults.consoleErrors.length > 20) {
      __rvResults.consoleErrors = __rvResults.consoleErrors.slice(-20);
    }
    __origConsoleError.apply(console, arguments);
  };

  window.addEventListener('error', function(event) {
    __rvResults.errors.push({
      message: event.message || 'Unknown error',
      filename: event.filename || '',
      lineno: event.lineno || 0,
      colno: event.colno || 0
    });
  });

  window.addEventListener('unhandledrejection', function(event) {
    var reason = event.reason;
    __rvResults.errors.push({
      message: reason && reason.message ? reason.message : String(reason),
      type: 'unhandled-promise-rejection'
    });
  });

  setTimeout(function() {
    var root = document.getElementById('root');
    if (root) {
      __rvResults.rootRendered = root.children.length > 0;
    }

    var hasErrorBoundary = document.querySelector('[data-error-boundary]') !== null ||
      document.querySelector('.error-boundary') !== null;
    __rvResults.hasErrorBoundary = hasErrorBoundary;

    var report = {
      type: 'runtime-validation-report',
      results: __rvResults,
      checks: {
        rootHasChildren: __rvResults.rootRendered,
        noUnhandledErrors: __rvResults.errors.length === 0,
        noConsoleErrors: __rvResults.consoleErrors.length === 0,
        hasErrorBoundary: __rvResults.hasErrorBoundary
      },
      passed: __rvResults.rootRendered && __rvResults.errors.length === 0
    };

    if (window.parent && window.parent !== window) {
      window.parent.postMessage(report, '*');
    }
  }, 2000);
})();
`.trim();

    return { script, checks };
  }
}

export const runtimeValidationService = RuntimeValidationService.getInstance();
