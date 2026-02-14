import { BaseService } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";

interface ExecutionResult {
  success: boolean;
  rendered: boolean;
  hasContent: boolean;
  consoleErrors: string[];
  consoleWarnings: string[];
  renderTime: number;
  domNodeCount: number;
  interactiveElements: number;
  issues: ExecutionIssue[];
  score: number;
}

interface ExecutionIssue {
  type: "error" | "warning" | "info";
  category: "runtime" | "render" | "interaction" | "performance" | "accessibility";
  message: string;
  severity: number;
}

interface ValidationScript {
  html: string;
  checkScript: string;
  timeout: number;
}

class ExecutionValidationService extends BaseService {
  private static instance: ExecutionValidationService | undefined;
  private validationCount = 0;
  private averageScore = 0;

  private constructor() {
    super("ExecutionValidationService");
  }

  static getInstance(): ExecutionValidationService {
    if (!ExecutionValidationService.instance) {
      ExecutionValidationService.instance = new ExecutionValidationService();
    }
    return ExecutionValidationService.instance;
  }

  destroy(): void {}

  protected async doInitialize(): Promise<void> {
    this.log("Execution validation service initialized");
  }

  protected async doShutdown(): Promise<void> {}

  generateValidationBundle(code: string, projectName?: string): ValidationScript {
    const safeCode = code.replace(/<\/script>/gi, "<\\/script>");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${projectName || "Validation"}</title>
  <script src="https://cdn.tailwindcss.com"><\/script>
  <script src="https://unpkg.com/react@18/umd/react.development.js"><\/script>
  <script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"><\/script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"><\/script>
  <style>
    body { font-family: system-ui, sans-serif; margin: 0; padding: 16px; }
    * { box-sizing: border-box; }
  </style>
</head>
<body>
  <div id="root"></div>
  <script>
    window.__validationErrors = [];
    window.__validationWarnings = [];
    window.__renderComplete = false;
    window.__renderStartTime = performance.now();

    var origError = console.error;
    var origWarn = console.warn;
    console.error = function() {
      window.__validationErrors.push(Array.prototype.slice.call(arguments).join(' '));
      origError.apply(console, arguments);
    };
    console.warn = function() {
      window.__validationWarnings.push(Array.prototype.slice.call(arguments).join(' '));
      origWarn.apply(console, arguments);
    };

    window.addEventListener('error', function(e) {
      window.__validationErrors.push(e.message || 'Unknown error');
    });

    window.addEventListener('unhandledrejection', function(e) {
      window.__validationErrors.push('Unhandled promise: ' + (e.reason?.message || String(e.reason)));
    });
  <\/script>
  <script type="text/babel" data-type="module">
    try {
      ${safeCode}
      window.__renderComplete = true;
    } catch(e) {
      window.__validationErrors.push('Execution error: ' + e.message);
    }
  <\/script>
  <script>
    setTimeout(function() {
      window.__renderEndTime = performance.now();
      window.__renderComplete = true;
    }, 2000);
  <\/script>
</body>
</html>`;

    const checkScript = this.buildCheckScript();

    return {
      html,
      checkScript,
      timeout: 5000,
    };
  }

  analyzeCodeForPotentialIssues(code: string): ExecutionIssue[] {
    const issues: ExecutionIssue[] = [];

    if (!/ReactDOM\.(render|createRoot)|export\s+default|export\s+function/.test(code)) {
      issues.push({
        type: "warning",
        category: "render",
        message: "No ReactDOM render call or default export found - component may not render",
        severity: 8,
      });
    }

    const stateSetters = code.match(/set[A-Z]\w+/g) || [];
    const usedInHandlers = code.match(/onClick|onChange|onSubmit|onKeyDown|onKeyUp|onBlur|onFocus/g) || [];
    if (stateSetters.length > 0 && usedInHandlers.length === 0) {
      issues.push({
        type: "warning",
        category: "interaction",
        message: "State setters defined but no event handlers found - UI may be non-interactive",
        severity: 7,
      });
    }

    const useEffectCount = (code.match(/useEffect/g) || []).length;
    const depsArrays = (code.match(/useEffect\(\s*\(\)\s*=>\s*\{[^}]*\}\s*\)/g) || []).length;
    if (useEffectCount > 0 && depsArrays > 0) {
      issues.push({
        type: "warning",
        category: "runtime",
        message: "useEffect without dependency array may cause infinite re-renders",
        severity: 6,
      });
    }

    const fetchCalls = (code.match(/fetch\(|axios\.|\.get\(|\.post\(/g) || []).length;
    if (fetchCalls > 0) {
      issues.push({
        type: "info",
        category: "runtime",
        message: "API calls detected - these will fail without a backend server",
        severity: 4,
      });
    }

    const imgTags = (code.match(/<img\s/g) || []).length;
    const altAttrs = (code.match(/alt\s*=/g) || []).length;
    if (imgTags > altAttrs) {
      issues.push({
        type: "warning",
        category: "accessibility",
        message: `${imgTags - altAttrs} image(s) missing alt attributes`,
        severity: 3,
      });
    }

    const buttons = (code.match(/<button|<Button/g) || []).length;
    const clickHandlers = (code.match(/onClick/g) || []).length;
    if (buttons > clickHandlers) {
      issues.push({
        type: "warning",
        category: "interaction",
        message: `${buttons - clickHandlers} button(s) may be missing click handlers`,
        severity: 6,
      });
    }

    const inputs = (code.match(/<input|<Input|<textarea|<Textarea/g) || []).length;
    const changeHandlers = (code.match(/onChange|onInput|value\s*=/g) || []).length;
    if (inputs > 0 && changeHandlers === 0) {
      issues.push({
        type: "warning",
        category: "interaction",
        message: "Input elements found without change handlers - forms may not work",
        severity: 7,
      });
    }

    return issues;
  }

  scoreExecutionResult(result: Partial<ExecutionResult>): number {
    let score = 50;

    if (result.rendered) score += 15;
    if (result.hasContent) score += 10;
    if (result.consoleErrors && result.consoleErrors.length === 0) score += 15;
    if (result.consoleWarnings && result.consoleWarnings.length === 0) score += 5;

    if (result.domNodeCount && result.domNodeCount > 5) score += 5;
    if (result.interactiveElements && result.interactiveElements > 0) score += 10;

    if (result.consoleErrors) {
      score -= Math.min(result.consoleErrors.length * 10, 30);
    }
    if (result.renderTime && result.renderTime > 3000) score -= 10;

    const issues = result.issues || [];
    for (const issue of issues) {
      if (issue.type === "error") score -= issue.severity;
      if (issue.type === "warning") score -= Math.floor(issue.severity / 2);
    }

    const finalScore = Math.max(0, Math.min(100, score));
    this.updateStats(finalScore);
    return finalScore;
  }

  getStats() {
    return {
      totalValidations: this.validationCount,
      averageScore: Math.round(this.averageScore),
    };
  }

  private buildCheckScript(): string {
    return `(function() {
  var result = {
    rendered: false,
    hasContent: false,
    consoleErrors: window.__validationErrors || [],
    consoleWarnings: window.__validationWarnings || [],
    renderTime: (window.__renderEndTime || performance.now()) - (window.__renderStartTime || 0),
    domNodeCount: 0,
    interactiveElements: 0,
    issues: []
  };

  var root = document.getElementById('root');
  if (root) {
    result.rendered = root.children.length > 0;
    result.hasContent = (root.textContent || '').trim().length > 0;
    result.domNodeCount = root.querySelectorAll('*').length;

    var buttons = root.querySelectorAll('button, [role="button"]');
    var inputs = root.querySelectorAll('input, textarea, select');
    var links = root.querySelectorAll('a[href]');
    result.interactiveElements = buttons.length + inputs.length + links.length;

    if (!result.rendered) {
      result.issues.push({ type: 'error', category: 'render', message: 'Root element has no children - nothing rendered', severity: 10 });
    }
    if (!result.hasContent && result.rendered) {
      result.issues.push({ type: 'warning', category: 'render', message: 'Elements rendered but no visible text content', severity: 5 });
    }
    if (result.interactiveElements === 0 && result.rendered) {
      result.issues.push({ type: 'warning', category: 'interaction', message: 'No interactive elements (buttons, inputs, links) found', severity: 4 });
    }

    buttons.forEach(function(btn, idx) {
      if (!btn.textContent && !btn.getAttribute('aria-label') && !btn.querySelector('svg, img')) {
        result.issues.push({ type: 'warning', category: 'accessibility', message: 'Button ' + idx + ' has no accessible label', severity: 3 });
      }
    });

    var imgs = root.querySelectorAll('img');
    imgs.forEach(function(img, idx) {
      if (!img.alt) {
        result.issues.push({ type: 'warning', category: 'accessibility', message: 'Image ' + idx + ' missing alt text', severity: 3 });
      }
    });

    if (result.domNodeCount > 1000) {
      result.issues.push({ type: 'warning', category: 'performance', message: 'High DOM node count (' + result.domNodeCount + ') may impact performance', severity: 3 });
    }
  } else {
    result.issues.push({ type: 'error', category: 'render', message: 'No root element found', severity: 10 });
  }

  result.success = result.rendered && result.hasContent && result.consoleErrors.length === 0;

  window.parent.postMessage({ type: 'execution-validation-result', result: result }, '*');
  return result;
})();`;
  }

  private updateStats(score: number): void {
    this.validationCount++;
    this.averageScore = ((this.averageScore * (this.validationCount - 1)) + score) / this.validationCount;
  }
}

export const executionValidationService = lazyService(() => ExecutionValidationService.getInstance());
export type { ExecutionResult, ExecutionIssue, ValidationScript };
