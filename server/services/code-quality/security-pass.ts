import type { Issue } from "./types";

interface SecurityCheckResult {
  code: string;
  issues: Issue[];
}

export function runSecurityPass(code: string): SecurityCheckResult {
  const issues: Issue[] = [];

  checkEvalUsage(code, issues);
  checkInnerHTML(code, issues);
  checkHardcodedSecrets(code, issues);
  checkInsecureHttp(code, issues);
  checkSQLInjection(code, issues);
  checkPrototypePollution(code, issues);
  checkOpenRedirect(code, issues);
  checkDocumentWrite(code, issues);
  checkCorsWildcard(code, issues);
  checkDisabledSecurity(code, issues);
  checkLocalStorageSensitive(code, issues);
  checkConsoleSensitive(code, issues);

  return { code, issues };
}

function checkEvalUsage(code: string, issues: Issue[]) {
  if (/\beval\s*\(/.test(code)) {
    issues.push({
      type: "security-eval",
      severity: "error",
      message: "eval() usage detected — executes arbitrary code and is a critical security risk. Use JSON.parse() for data or safer alternatives.",
      fixed: false,
    });
  }
  if (/new\s+Function\s*\(/.test(code)) {
    issues.push({
      type: "security-new-function",
      severity: "warning",
      message: "new Function() is similar to eval() and can execute arbitrary code. Use predefined functions instead.",
      fixed: false,
    });
  }
  if (/(?:setTimeout|setInterval)\s*\(\s*['"`]/.test(code)) {
    issues.push({
      type: "security-settimeout-string",
      severity: "warning",
      message: "setTimeout/setInterval with string argument acts like eval(). Pass a function reference instead.",
      fixed: false,
    });
  }
}

function checkInnerHTML(code: string, issues: Issue[]) {
  if (/dangerouslySetInnerHTML/.test(code)) {
    issues.push({
      type: "security-dangerously-set-html",
      severity: "warning",
      message: "dangerouslySetInnerHTML can introduce XSS vulnerabilities. Sanitize content with DOMPurify before use.",
      fixed: false,
    });
  }
  if (/\.innerHTML\s*=\s*(?!['"`]\s*['"`])/.test(code)) {
    issues.push({
      type: "security-innerhtml",
      severity: "warning",
      message: "Direct innerHTML assignment can lead to XSS. Use textContent or sanitize input with DOMPurify.",
      fixed: false,
    });
  }
}

function checkDocumentWrite(code: string, issues: Issue[]) {
  if (/document\.write\s*\(/.test(code)) {
    issues.push({
      type: "security-document-write",
      severity: "warning",
      message: "document.write() can be exploited for XSS. Use DOM manipulation methods instead.",
      fixed: false,
    });
  }
}

function checkHardcodedSecrets(code: string, issues: Issue[]) {
  const secretPattern = /(?:api[_-]?key|api[_-]?secret|auth[_-]?token|access[_-]?token|secret[_-]?key|private[_-]?key|password)\s*[:=]\s*['"`][A-Za-z0-9+/=_\-]{16,}['"`]/gi;
  const matches = code.match(secretPattern);
  if (matches && matches.length > 0) {
    issues.push({
      type: "security-hardcoded-secret",
      severity: "error",
      message: `Found ${matches.length} potential hardcoded secret(s). Move to environment variables.`,
      fixed: false,
    });
  }
  if (/(?:AKIA|ASIA)[A-Z0-9]{16}/.test(code)) {
    issues.push({
      type: "security-aws-key",
      severity: "error",
      message: "AWS access key pattern detected. Use IAM roles or environment variables instead.",
      fixed: false,
    });
  }
}

function checkInsecureHttp(code: string, issues: Issue[]) {
  const httpPattern = /['"`]http:\/\/(?!localhost|127\.0\.0\.1|0\.0\.0\.0)[^'"`\s]+['"`]/g;
  const matches = code.match(httpPattern);
  if (matches && matches.length > 0) {
    issues.push({
      type: "security-insecure-http",
      severity: "warning",
      message: `Found ${matches.length} insecure HTTP URL(s). Use HTTPS for external requests.`,
      fixed: false,
    });
  }
}

function checkSQLInjection(code: string, issues: Issue[]) {
  if (/(?:SELECT|INSERT|UPDATE|DELETE|DROP)\s+.*\$\{/gi.test(code)) {
    issues.push({
      type: "security-sql-injection-template",
      severity: "error",
      message: "Potential SQL injection via template literal interpolation. Use parameterized queries.",
      fixed: false,
    });
  }
  if (/(?:query|execute|sql)\s*\(\s*['"`](?:SELECT|INSERT|UPDATE|DELETE)\b[^'"`]*['"`]\s*\+/gi.test(code)) {
    issues.push({
      type: "security-sql-injection-concat",
      severity: "error",
      message: "SQL query built with + concatenation. Use parameterized queries with placeholders.",
      fixed: false,
    });
  }
}

function checkPrototypePollution(code: string, issues: Issue[]) {
  if (/\[(?:key|prop|name|field|attr|k)\]\s*=/.test(code)) {
    issues.push({
      type: "security-prototype-pollution",
      severity: "warning",
      message: "Dynamic property assignment may enable prototype pollution. Validate property names against a whitelist.",
      fixed: false,
    });
  }
}

function checkOpenRedirect(code: string, issues: Issue[]) {
  if (/(?:redirect|location\.href|window\.location)\s*=\s*(?:req\.(?:query|params|body)\.)/.test(code)) {
    issues.push({
      type: "security-open-redirect",
      severity: "warning",
      message: "Potential open redirect vulnerability. Validate redirect URLs against an allowlist.",
      fixed: false,
    });
  }
}

function checkCorsWildcard(code: string, issues: Issue[]) {
  if (/(?:cors|Access-Control-Allow-Origin)\s*[:(]\s*['"`]\*['"`]/gi.test(code)) {
    issues.push({
      type: "security-cors-wildcard",
      severity: "warning",
      message: "CORS wildcard origin allows any website to make requests. Specify allowed origins explicitly.",
      fixed: false,
    });
  }
}

function checkDisabledSecurity(code: string, issues: Issue[]) {
  if (/(?:csrf|helmet|csp|xss|security)\s*[:=]\s*(?:false|disabled|off)/gi.test(code)) {
    issues.push({
      type: "security-disabled-feature",
      severity: "warning",
      message: "Security feature explicitly disabled. Configure properly rather than disabling.",
      fixed: false,
    });
  }
}

function checkLocalStorageSensitive(code: string, issues: Issue[]) {
  if (/localStorage\.setItem\s*\(\s*['"`](?:token|password|secret|auth|session|jwt|api[_-]?key)/gi.test(code)) {
    issues.push({
      type: "security-localstorage-sensitive",
      severity: "warning",
      message: "Sensitive data stored in localStorage. Use httpOnly cookies or encrypt before storing.",
      fixed: false,
    });
  }
}

function checkConsoleSensitive(code: string, issues: Issue[]) {
  if (/console\.log\s*\([^)]*(?:password|token|secret|key|credential|apiKey)[^)]*\)/gi.test(code)) {
    issues.push({
      type: "security-console-sensitive",
      severity: "warning",
      message: "Sensitive data in console.log. Remove or redact in production code.",
      fixed: false,
    });
  }
}
