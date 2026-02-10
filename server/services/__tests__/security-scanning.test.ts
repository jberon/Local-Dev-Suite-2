import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));
vi.mock("../../lib/lazy-service", () => ({
  lazyService: (fn: () => any) => fn(),
}));

import { securityScanningService } from "../security-scanning.service";

describe("SecurityScanningService", () => {
  const service = securityScanningService;

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("scanFiles", () => {
    it("should return clean result for safe files", async () => {
      const files = [
        { path: "src/app.ts", content: "const greeting = 'hello';\n" },
      ];
      const result = await service.scanFiles(files);
      expect(result.score).toBeGreaterThan(0);
      expect(result.summary.scannedFiles).toBe(1);
      expect(result.recommendations.length).toBeGreaterThan(0);
    });

    it("should skip non-scannable file types", async () => {
      const files = [
        { path: "image.png", content: "binary stuff" },
      ];
      const result = await service.scanFiles(files);
      expect(result.summary.scannedFiles).toBe(0);
    });

    it("should detect dangerouslySetInnerHTML (XSS)", async () => {
      const files = [
        {
          path: "src/comp.tsx",
          content: 'const el = <div dangerouslySetInnerHTML={ { __html: data } } />;\n',
        },
      ];
      const result = await service.scanFiles(files);
      const xssIssue = result.issues.find((i) => i.type === "xss");
      expect(xssIssue).toBeDefined();
      expect(xssIssue?.severity).toBe("high");
    });

    it("should detect innerHTML assignment", async () => {
      const files = [
        {
          path: "src/util.ts",
          content: 'element.innerHTML = userInput;\n',
        },
      ];
      const result = await service.scanFiles(files);
      const xssIssue = result.issues.find((i) => i.type === "xss");
      expect(xssIssue).toBeDefined();
    });

    it("should detect SQL injection via string interpolation", async () => {
      const files = [
        {
          path: "server/db.ts",
          content: 'db.query(`SELECT * FROM users WHERE id = ${userId}`);\n',
        },
      ];
      const result = await service.scanFiles(files);
      const sqlIssue = result.issues.find((i) => i.type === "sql_injection");
      expect(sqlIssue).toBeDefined();
    });

    it("should detect exposed API keys", async () => {
      const files = [
        {
          path: "src/config.ts",
          content: 'const apikey = "abcdefghijklmnopqrstuvwxyz1234567890";\n',
        },
      ];
      const result = await service.scanFiles(files);
      const secretIssue = result.issues.find(
        (i) => i.type === "exposed_secret"
      );
      expect(secretIssue).toBeDefined();
    });

    it("should detect Stripe keys", async () => {
      const files = [
        {
          path: "src/payment.ts",
          content: 'const key = "sk_live_12345678901234567890123456";\n',
        },
      ];
      const result = await service.scanFiles(files);
      const stripeIssue = result.issues.find(
        (i) => i.type === "exposed_secret" && i.message.includes("Stripe")
      );
      expect(stripeIssue).toBeDefined();
    });

    it("should detect hardcoded passwords", async () => {
      const files = [
        {
          path: "src/auth.ts",
          content: 'const password = "mysecretpassword123";\n',
        },
      ];
      const result = await service.scanFiles(files);
      const pwdIssue = result.issues.find(
        (i) => i.type === "hardcoded_credential"
      );
      expect(pwdIssue).toBeDefined();
    });

    it("should detect eval usage", async () => {
      const files = [
        {
          path: "src/exec.ts",
          content: 'const result = eval(code);\n',
        },
      ];
      const result = await service.scanFiles(files);
      const evalIssue = result.issues.find((i) => i.type === "eval_usage");
      expect(evalIssue).toBeDefined();
    });

    it("should detect Math.random for security", async () => {
      const files = [
        {
          path: "src/token.ts",
          content: "const token = Math.random().toString(36);\n",
        },
      ];
      const result = await service.scanFiles(files);
      const randomIssue = result.issues.find(
        (i) => i.type === "insecure_random"
      );
      expect(randomIssue).toBeDefined();
    });

    it("should detect insecure HTTP URLs", async () => {
      const files = [
        {
          path: "src/api.ts",
          content: 'const url = "http://example.com/api";\n',
        },
      ];
      const result = await service.scanFiles(files);
      const httpIssue = result.issues.find((i) => i.type === "insecure_http");
      expect(httpIssue).toBeDefined();
    });

    it("should not flag localhost HTTP URLs", async () => {
      const files = [
        {
          path: "src/dev.ts",
          content: 'const url = "http://localhost:3000";\n',
        },
      ];
      const result = await service.scanFiles(files);
      const httpIssue = result.issues.find((i) => i.type === "insecure_http");
      expect(httpIssue).toBeUndefined();
    });

    it("should detect sensitive data logging", async () => {
      const files = [
        {
          path: "src/auth.ts",
          content: 'console.log("password:", password);\n',
        },
      ];
      const result = await service.scanFiles(files);
      const logIssue = result.issues.find(
        (i) => i.type === "sensitive_data_exposure"
      );
      expect(logIssue).toBeDefined();
    });

    it("should scan .env files for sensitive values", async () => {
      const files = [
        {
          path: ".env",
          content: "DATABASE_SECRET_KEY=someverylongsecretvalue123456\n",
        },
      ];
      const result = await service.scanFiles(files);
      expect(result.summary.scannedFiles).toBe(1);
    });

    it("should calculate security score", async () => {
      const files = [
        {
          path: "src/bad.ts",
          content: 'eval(code);\nconst password = "secret123456";\n',
        },
      ];
      const result = await service.scanFiles(files);
      expect(result.score).toBeLessThan(100);
    });

    it("should generate recommendations based on issues", async () => {
      const files = [
        {
          path: "src/bad.ts",
          content: 'eval(code);\nconst password = "secret123456";\n',
        },
      ];
      const result = await service.scanFiles(files);
      expect(result.recommendations.length).toBeGreaterThan(0);
    });

    it("should include issue details", async () => {
      const files = [
        { path: "src/x.ts", content: "eval(code);\n" },
      ];
      const result = await service.scanFiles(files);
      for (const issue of result.issues) {
        expect(issue.severity).toBeDefined();
        expect(issue.type).toBeDefined();
        expect(issue.filePath).toBe("src/x.ts");
        expect(issue.line).toBeGreaterThan(0);
        expect(issue.message).toBeTruthy();
        expect(issue.recommendation).toBeTruthy();
      }
    });
  });

  describe("scanSingleFile", () => {
    it("should scan a single file", () => {
      const issues = service.scanSingleFile(
        "eval(code);\n",
        "src/test.ts"
      );
      expect(Array.isArray(issues)).toBe(true);
      expect(issues.length).toBeGreaterThan(0);
    });
  });

  describe("destroy", () => {
    it("should not throw on destroy", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
