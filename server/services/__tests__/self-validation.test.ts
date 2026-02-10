import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { selfValidationService } from "../self-validation.service";

describe("SelfValidationService", () => {
  const service = selfValidationService;

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("validate", () => {
    it("should validate valid code", () => {
      const result = service.validate(
        'export const greet = (name: string) => `Hello, ${name}`;\n',
        "src/greet.ts"
      );
      expect(result.isValid).toBe(true);
      expect(result.score).toBeGreaterThan(0);
    });

    it("should detect unmatched braces", () => {
      const result = service.validate("function foo() { return 1;", "src/foo.ts");
      const bracketIssue = result.issues.find(
        (i) => i.type === "syntax" && i.message.includes("brace")
      );
      expect(bracketIssue).toBeDefined();
      expect(result.isValid).toBe(false);
    });

    it("should detect unmatched parentheses", () => {
      const result = service.validate("const x = (1 + 2;", "src/foo.ts");
      const parenIssue = result.issues.find(
        (i) => i.type === "syntax" && i.message.includes("paren")
      );
      expect(parenIssue).toBeDefined();
    });

    it("should detect dangerouslySetInnerHTML without sanitization", () => {
      const result = service.validate(
        '<div dangerouslySetInnerHTML={{ __html: content }} />\nexport default Comp;\n',
        "src/Comp.tsx"
      );
      const secIssue = result.issues.find(
        (i) =>
          i.type === "security" &&
          i.message.includes("dangerouslySetInnerHTML")
      );
      expect(secIssue).toBeDefined();
    });

    it("should detect eval usage", () => {
      const result = service.validate(
        'eval("alert(1)");\nexport default x;\n',
        "src/bad.ts"
      );
      const evalIssue = result.issues.find(
        (i) => i.type === "security" && i.message.includes("eval")
      );
      expect(evalIssue).toBeDefined();
    });

    it("should detect hardcoded secrets", () => {
      const result = service.validate(
        'const api_key = "sk_live_abcdefghijklmnop";\nexport default x;\n',
        "src/config.ts"
      );
      const secretIssue = result.issues.find(
        (i) => i.type === "security" && i.message.includes("secret")
      );
      expect(secretIssue).toBeDefined();
    });

    it("should detect excessive any usage", () => {
      const result = service.validate(
        "const a: any = 1;\nconst b: any = 2;\nconst c: any = 3;\nconst d: any = 4;\nexport default a;\n",
        "src/typed.ts"
      );
      const anyIssue = result.issues.find(
        (i) => i.type === "type" && i.message.includes("any")
      );
      expect(anyIssue).toBeDefined();
    });

    it("should detect console.log statements", () => {
      const result = service.validate(
        'console.log("debug");\nexport default x;\n',
        "src/app.ts"
      );
      const consoleIssue = result.issues.find(
        (i) => i.type === "style" && i.message.includes("console")
      );
      expect(consoleIssue).toBeDefined();
    });

    it("should warn about missing exports in ts/tsx files", () => {
      const result = service.validate("const x = 1;\n", "src/util.ts");
      const exportIssue = result.issues.find(
        (i) => i.type === "completeness" && i.message.includes("export")
      );
      expect(exportIssue).toBeDefined();
    });

    it("should calculate score based on issues", () => {
      const good = service.validate("export const a = 1;\n", "src/a.ts");
      const bad = service.validate(
        "const x = (1 + 2;\neval('bad');\nexport default x;\n",
        "src/b.ts"
      );
      expect(good.score).toBeGreaterThan(bad.score);
    });

    it("should auto-fix fixable issues when autoFix is enabled", () => {
      const result = service.validate(
        'console.log("hi");\nexport default x;\n',
        "src/c.ts"
      );
      expect(result).toHaveProperty("autoFixApplied");
    });

    it("should generate suggestions", () => {
      const result = service.validate(
        "const x = (1 + 2;\neval('bad');\n",
        "src/d.ts"
      );
      expect(result.suggestions.length).toBeGreaterThan(0);
    });
  });

  describe("validateWithRetry", () => {
    it("should retry validation with fix callback", async () => {
      const onFix = vi.fn().mockResolvedValue("export const x = 1;\n");
      const result = await service.validateWithRetry(
        "const x = (1;\n",
        "src/e.ts",
        onFix
      );
      expect(result).toBeDefined();
      expect(result).toHaveProperty("isValid");
    });

    it("should handle fix callback failure", async () => {
      const onFix = vi.fn().mockRejectedValue(new Error("fix failed"));
      const result = await service.validateWithRetry(
        "const x = (1;\n",
        "src/f.ts",
        onFix
      );
      expect(result).toBeDefined();
    });
  });

  describe("addRule", () => {
    it("should add a custom rule", () => {
      const rulesBefore = service.getRules().length;
      service.addRule({
        id: "custom-test",
        name: "Test Rule",
        check: () => [],
        enabled: true,
      });
      expect(service.getRules().length).toBe(rulesBefore + 1);
    });
  });

  describe("enableRule", () => {
    it("should enable/disable a rule", () => {
      service.enableRule("syntax-brackets", false);
      const rule = service.getRules().find((r) => r.id === "syntax-brackets");
      expect(rule?.enabled).toBe(false);
      service.enableRule("syntax-brackets", true);
    });
  });

  describe("setConfig / getConfig", () => {
    it("should update and retrieve config", () => {
      service.setConfig({ strictMode: true });
      const config = service.getConfig();
      expect(config.strictMode).toBe(true);
      service.setConfig({ strictMode: false });
    });
  });

  describe("getRules", () => {
    it("should return list of rules", () => {
      const rules = service.getRules();
      expect(rules.length).toBeGreaterThan(0);
      for (const rule of rules) {
        expect(rule.id).toBeTruthy();
        expect(rule.name).toBeTruthy();
        expect(typeof rule.enabled).toBe("boolean");
      }
    });
  });

  describe("destroy", () => {
    it("should not throw on destroy", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
