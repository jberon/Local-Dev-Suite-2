import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { codeStyleEnforcerService } from "../code-style-enforcer.service";

describe("CodeStyleEnforcerService", () => {
  const service = codeStyleEnforcerService;

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("formatCode", () => {
    it("should normalize CRLF to LF", () => {
      const result = service.formatCode("const a = 1;\r\nconst b = 2;\r\n");
      expect(result.formatted).not.toContain("\r");
    });

    it("should ensure final newline", () => {
      const result = service.formatCode("const a = 1;");
      expect(result.formatted.endsWith("\n")).toBe(true);
    });

    it("should remove trailing whitespace", () => {
      const result = service.formatCode("const a = 1;   \nconst b = 2;  ");
      const lines = result.formatted.split("\n");
      for (const line of lines) {
        expect(line).toBe(line.trimEnd());
      }
    });

    it("should report changed=true when code is modified", () => {
      const result = service.formatCode("const a=1");
      expect(result.changed).toBe(true);
    });

    it("should report changed=false for already-formatted code", () => {
      const formatted = service.formatCode("const a = 1;\n").formatted;
      const result = service.formatCode(formatted);
      expect(result.changed).toBe(false);
    });

    it("should normalize operator spacing", () => {
      const result = service.formatCode("if (a===b) {}\n");
      expect(result.formatted).toContain(" === ");
    });

    it("should normalize comma spacing", () => {
      const result = service.formatCode("const arr = [1,2,3];\n");
      expect(result.formatted).toContain(", ");
    });

    it("should add bracket spacing when enabled", () => {
      const result = service.formatCode("const x = {a: 1};\n", { bracketSpacing: true });
      expect(result.formatted).toContain("{ ");
    });

    it("should normalize arrow function parens when arrowParens=always", () => {
      const result = service.formatCode("const fn = x => x + 1;\n", { arrowParens: "always" });
      expect(result.formatted).toContain("(x) =>");
    });

    it("should remove arrow function parens when arrowParens=avoid", () => {
      const result = service.formatCode("const fn = (x) => x + 1;\n", { arrowParens: "avoid" });
      expect(result.formatted).toContain("x =>");
    });

    it("should remove trailing commas when trailingComma=none", () => {
      const result = service.formatCode("const obj = {\n  a: 1,\n};\n", { trailingComma: "none" });
      expect(result.formatted).not.toMatch(/,\s*\n\s*\}/);
    });

    it("should return issues array", () => {
      const result = service.formatCode("const a=1");
      expect(Array.isArray(result.issues)).toBe(true);
    });
  });

  describe("setDefaultOptions", () => {
    it("should update default options", () => {
      service.setDefaultOptions({ tabWidth: 4 });
      const result = service.formatCode("  const a = 1;\n");
      expect(result).toBeDefined();
      service.setDefaultOptions({ tabWidth: 2 });
    });
  });

  describe("formatMultipleFiles", () => {
    it("should format multiple files", () => {
      const results = service.formatMultipleFiles([
        { path: "src/a.ts", content: "const a=1" },
        { path: "src/b.js", content: "const b=2" },
      ]);
      expect(results).toHaveLength(2);
      for (const r of results) {
        expect(r.path).toBeTruthy();
        expect(r.result.formatted).toBeTruthy();
      }
    });

    it("should apply json-specific options for json files", () => {
      const results = service.formatMultipleFiles([
        { path: "config.json", content: '{"a": 1}' },
      ]);
      expect(results).toHaveLength(1);
    });
  });

  describe("generateEslintConfig", () => {
    it("should return eslint config object", () => {
      const config = service.generateEslintConfig();
      expect(config).toHaveProperty("root", true);
      expect(config).toHaveProperty("rules");
      expect(config).toHaveProperty("extends");
    });
  });

  describe("generatePrettierConfig", () => {
    it("should return prettier config object", () => {
      const config = service.generatePrettierConfig();
      expect(config).toHaveProperty("printWidth");
      expect(config).toHaveProperty("tabWidth");
      expect(config).toHaveProperty("semi");
      expect(config).toHaveProperty("singleQuote");
    });
  });

  describe("destroy", () => {
    it("should not throw on destroy", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
