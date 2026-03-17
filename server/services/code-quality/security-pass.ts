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

  return { code, issues };
}

function checkEvalUsage(code: string, issues: Issue[]) {
  if (/\beval\s*\(/.test(code)) {
    issues.push({
      type: "security-eval",
      severity: "error",
      message: "eval() usage detected. This can execute arbitrary code and is a security risk.",
      fixed: false,
    });
  }
  if (/new\s+Function\s*\(/.test(code)) {
    issues.push({
      type: "security-new-function",
      severity: "warning",
      message: "new Function() is similar to eval() and can execute arbitrary code.",
      fixed: false,
    });
  }
}

function checkInnerHTML(code: string, issues: Issue[]) {
  if (/dangerouslySetInnerHTML/.test(code)) {
    issues.push({
      type: "security-dangerously-set-html",
      severity: "warning",
      message: "dangerouslySetInnerHTML can introduce XSS vulnerabilities. Ensure content is sanitized.",
      fixed: false,
    });
  }
  if (/\.innerHTML\s*=\s*(?!['"`]\s*['"`])/.test(code)) {
    issues.push({
      type: "security-innerhtml",
      severity: "warning",
      message: "Direct innerHTML assignment can lead to XSS. Use textContent or sanitize input.",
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
      message: `Found ${matches.length} potential hardcoded secret(s). Use environment variables instead.`,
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
      type: "security-sql-injection",
      severity: "error",
      message: "Potential SQL injection via template literal interpolation. Use parameterized queries.",
      fixed: false,
    });
  }
}

function checkPrototypePollution(code: string, issues: Issue[]) {
  if (/\[(?:key|prop|name|field|attr|k)\]\s*=/.test(code)) {
    issues.push({
      type: "security-prototype-pollution",
      severity: "warning",
      message: "Dynamic property assignment may enable prototype pollution. Validate property names.",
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
