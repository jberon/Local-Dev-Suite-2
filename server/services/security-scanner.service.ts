import { BaseService } from "../lib/base-service";
import type { SecurityFinding, SecurityScanResult } from "@shared/schema";
import { computeSecurityScore } from "@shared/schema";
import { randomUUID } from "crypto";

interface SecurityRule {
  id: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  category: "xss" | "injection" | "secrets" | "eval" | "insecure-http" | "data-exposure" | "prototype-pollution" | "misc";
  title: string;
  description: string;
  pattern: RegExp;
  suggestedFix: string;
  fileFilter?: RegExp;
}

const SECURITY_RULES: SecurityRule[] = [
  {
    id: "xss-dangerously-set-html",
    severity: "high",
    category: "xss",
    title: "Dangerous HTML injection via dangerouslySetInnerHTML",
    description: "Using dangerouslySetInnerHTML can introduce XSS vulnerabilities if the content is not properly sanitized.",
    pattern: /dangerouslySetInnerHTML\s*=\s*\{\s*\{\s*__html\s*:/g,
    suggestedFix: "Use a sanitization library like DOMPurify before passing HTML content, or render text content directly.",
  },
  {
    id: "xss-innerhtml-assignment",
    severity: "high",
    category: "xss",
    title: "Direct innerHTML assignment",
    description: "Setting innerHTML directly can expose the application to XSS attacks.",
    pattern: /\.innerHTML\s*=\s*(?!['"`]\s*['"`])/g,
    suggestedFix: "Use textContent for plain text, or sanitize HTML with DOMPurify before assignment.",
  },
  {
    id: "xss-document-write",
    severity: "high",
    category: "xss",
    title: "document.write usage",
    description: "document.write can be exploited for XSS and interferes with page rendering.",
    pattern: /document\.write\s*\(/g,
    suggestedFix: "Use DOM manipulation methods (createElement, appendChild) instead of document.write.",
  },
  {
    id: "eval-usage",
    severity: "critical",
    category: "eval",
    title: "eval() usage detected",
    description: "eval() executes arbitrary code and is a significant security risk, especially with user-controlled input.",
    pattern: /\beval\s*\(/g,
    suggestedFix: "Replace eval() with JSON.parse() for data, or use safer alternatives like Function constructor with strict input validation.",
  },
  {
    id: "eval-new-function",
    severity: "high",
    category: "eval",
    title: "new Function() constructor usage",
    description: "new Function() is essentially eval() and can execute arbitrary code.",
    pattern: /new\s+Function\s*\(/g,
    suggestedFix: "Avoid dynamic code execution. Use predefined functions or a safe expression parser instead.",
  },
  {
    id: "eval-settimeout-string",
    severity: "medium",
    category: "eval",
    title: "setTimeout/setInterval with string argument",
    description: "Passing a string to setTimeout/setInterval acts like eval and can execute arbitrary code.",
    pattern: /(?:setTimeout|setInterval)\s*\(\s*['"`]/g,
    suggestedFix: "Pass a function reference instead of a string to setTimeout/setInterval.",
  },
  {
    id: "secrets-hardcoded-api-key",
    severity: "critical",
    category: "secrets",
    title: "Hardcoded API key or secret",
    description: "API keys, tokens, or secrets should never be hardcoded in source code.",
    pattern: /(?:api[_-]?key|api[_-]?secret|auth[_-]?token|access[_-]?token|secret[_-]?key|private[_-]?key|password)\s*[:=]\s*['"`][A-Za-z0-9+/=_\-]{16,}['"`]/gi,
    suggestedFix: "Move secrets to environment variables and access them via process.env or a secrets manager.",
  },
  {
    id: "secrets-aws-key",
    severity: "critical",
    category: "secrets",
    title: "AWS access key detected",
    description: "AWS access keys should not be hardcoded in application code.",
    pattern: /(?:AKIA|ASIA)[A-Z0-9]{16}/g,
    suggestedFix: "Use AWS IAM roles, environment variables, or AWS Secrets Manager instead of hardcoding keys.",
  },
  {
    id: "secrets-jwt-hardcoded",
    severity: "high",
    category: "secrets",
    title: "Hardcoded JWT or bearer token",
    description: "Tokens should be dynamically retrieved, not hardcoded in source.",
    pattern: /(?:Bearer|jwt)\s+eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
    suggestedFix: "Retrieve tokens dynamically from authentication services or secure storage.",
  },
  {
    id: "insecure-http-url",
    severity: "medium",
    category: "insecure-http",
    title: "Insecure HTTP URL",
    description: "Using HTTP instead of HTTPS exposes data to man-in-the-middle attacks.",
    pattern: /['"`]http:\/\/(?!localhost|127\.0\.0\.1|0\.0\.0\.0)[^'"`\s]+['"`]/g,
    suggestedFix: "Use HTTPS URLs for all external requests to ensure data is encrypted in transit.",
  },
  {
    id: "injection-sql-concat",
    severity: "critical",
    category: "injection",
    title: "Potential SQL injection via string concatenation",
    description: "Building SQL queries with string concatenation can lead to SQL injection vulnerabilities.",
    pattern: /(?:SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER)\s+.*\$\{/gi,
    suggestedFix: "Use parameterized queries or an ORM like Drizzle to prevent SQL injection.",
  },
  {
    id: "injection-sql-plus-concat",
    severity: "high",
    category: "injection",
    title: "SQL query built with + concatenation",
    description: "Concatenating user input into SQL queries enables SQL injection attacks.",
    pattern: /(?:query|execute|sql)\s*\(\s*['"`](?:SELECT|INSERT|UPDATE|DELETE)\b[^'"`]*['"`]\s*\+/gi,
    suggestedFix: "Use parameterized queries with placeholders ($1, $2) instead of string concatenation.",
  },
  {
    id: "data-exposure-console-log-sensitive",
    severity: "medium",
    category: "data-exposure",
    title: "Sensitive data in console.log",
    description: "Logging sensitive data like passwords, tokens, or keys can expose credentials in production.",
    pattern: /console\.log\s*\([^)]*(?:password|token|secret|key|credential|apiKey)[^)]*\)/gi,
    suggestedFix: "Remove or redact sensitive data from console.log statements, especially in production code.",
  },
  {
    id: "data-exposure-localstorage-sensitive",
    severity: "medium",
    category: "data-exposure",
    title: "Sensitive data stored in localStorage",
    description: "localStorage is accessible to any JavaScript on the page and is not suitable for sensitive data.",
    pattern: /localStorage\.setItem\s*\(\s*['"`](?:token|password|secret|auth|session|jwt|api[_-]?key)/gi,
    suggestedFix: "Use httpOnly cookies for authentication tokens, or encrypt data before storing in localStorage.",
  },
  {
    id: "prototype-pollution-bracket",
    severity: "high",
    category: "prototype-pollution",
    title: "Potential prototype pollution",
    description: "Dynamic property assignment using user-controlled keys can lead to prototype pollution.",
    pattern: /\[(?:key|prop|name|field|attr|k)\]\s*=/g,
    suggestedFix: "Validate property names against a whitelist, or use Object.create(null) for dictionary objects.",
  },
  {
    id: "misc-cors-wildcard",
    severity: "medium",
    category: "misc",
    title: "CORS wildcard origin",
    description: "Using '*' as CORS origin allows any website to make requests to your API.",
    pattern: /(?:cors|Access-Control-Allow-Origin)\s*[:(]\s*['"`]\*['"`]/gi,
    suggestedFix: "Specify allowed origins explicitly instead of using a wildcard.",
  },
  {
    id: "misc-disable-security",
    severity: "high",
    category: "misc",
    title: "Security feature explicitly disabled",
    description: "Disabling security features like CSRF protection, helmet, or content security policy weakens application security.",
    pattern: /(?:csrf|helmet|csp|xss|security)\s*[:=]\s*(?:false|disabled|off)/gi,
    suggestedFix: "Keep security features enabled. If they cause issues, configure them properly rather than disabling them.",
  },
  {
    id: "misc-open-redirect",
    severity: "medium",
    category: "misc",
    title: "Potential open redirect",
    description: "Redirecting to user-supplied URLs can be exploited for phishing attacks.",
    pattern: /(?:redirect|location\.href|window\.location)\s*=\s*(?:req\.(?:query|params|body)\.|(?:searchParams|URLSearchParams))/g,
    suggestedFix: "Validate redirect URLs against an allowlist of trusted domains before redirecting.",
  },
];

interface ScanFileInput {
  path: string;
  content: string;
}

class SecurityScannerService extends BaseService {
  private static instance: SecurityScannerService;

  private constructor() {
    super("SecurityScannerService");
  }

  static getInstance(): SecurityScannerService {
    if (!SecurityScannerService.instance) {
      SecurityScannerService.instance = new SecurityScannerService();
    }
    return SecurityScannerService.instance;
  }

  destroy(): void {
    this.log("SecurityScannerService destroyed");
  }

  scanCode(projectId: string, code: string, filePath?: string): SecurityFinding[] {
    const findings: SecurityFinding[] = [];
    const lines = code.split("\n");

    for (const rule of SECURITY_RULES) {
      if (rule.fileFilter && filePath && !rule.fileFilter.test(filePath)) {
        continue;
      }

      const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
      let match: RegExpExecArray | null;

      while ((match = regex.exec(code)) !== null) {
        const lineNumber = this.getLineNumber(code, match.index);
        const snippetLine = lines[lineNumber - 1] || "";

        findings.push({
          id: randomUUID(),
          projectId,
          ruleId: rule.id,
          severity: rule.severity,
          category: rule.category,
          title: rule.title,
          description: rule.description,
          filePath: filePath || null,
          line: lineNumber,
          snippet: snippetLine.trim().substring(0, 200),
          suggestedFix: rule.suggestedFix,
          dismissed: false,
          dismissedAt: null,
          createdAt: Date.now(),
        });
      }
    }

    return findings;
  }

  scanFiles(projectId: string, files: ScanFileInput[]): SecurityScanResult {
    const allFindings: SecurityFinding[] = [];

    for (const file of files) {
      const fileFindings = this.scanCode(projectId, file.content, file.path);
      allFindings.push(...fileFindings);
    }

    const result: SecurityScanResult = {
      projectId,
      findings: allFindings,
      scannedAt: Date.now(),
      scannedFiles: files.length,
      totalIssues: allFindings.length,
      criticalCount: allFindings.filter(f => f.severity === "critical").length,
      highCount: allFindings.filter(f => f.severity === "high").length,
      mediumCount: allFindings.filter(f => f.severity === "medium").length,
      lowCount: allFindings.filter(f => f.severity === "low").length,
      securityScore: computeSecurityScore(allFindings),
    };

    this.log("Security scan completed", {
      projectId,
      files: files.length,
      findings: allFindings.length,
      critical: result.criticalCount,
      high: result.highCount,
    });

    return result;
  }

  scanSingleCode(projectId: string, code: string): SecurityScanResult {
    const findings = this.scanCode(projectId, code);
    return {
      projectId,
      findings,
      scannedAt: Date.now(),
      scannedFiles: 1,
      totalIssues: findings.length,
      criticalCount: findings.filter(f => f.severity === "critical").length,
      highCount: findings.filter(f => f.severity === "high").length,
      mediumCount: findings.filter(f => f.severity === "medium").length,
      lowCount: findings.filter(f => f.severity === "low").length,
      securityScore: computeSecurityScore(findings),
    };
  }

  getRules(): Array<{ id: string; severity: string; category: string; title: string; description: string }> {
    return SECURITY_RULES.map(r => ({
      id: r.id,
      severity: r.severity,
      category: r.category,
      title: r.title,
      description: r.description,
    }));
  }

  private getLineNumber(code: string, index: number): number {
    const before = code.substring(0, index);
    return (before.match(/\n/g) || []).length + 1;
  }
}

export const securityScannerService = SecurityScannerService.getInstance();
