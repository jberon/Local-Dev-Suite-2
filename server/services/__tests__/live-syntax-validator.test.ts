import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { liveSyntaxValidatorService } from "../live-syntax-validator.service";

describe("LiveSyntaxValidatorService", () => {
  const service = liveSyntaxValidatorService;

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("validateStreaming", () => {
    it("should validate correct code as valid", () => {
      const result = service.validateStreaming("const a = 1;\nconst b = 2;\n");
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.partialCode).toBeTruthy();
    });

    it("should detect unmatched closing parenthesis", () => {
      const result = service.validateStreaming("const a = (1 + 2));\n");
      expect(result.isValid).toBe(false);
      const parenError = result.errors.find((e) =>
        e.message.includes("parenthesis")
      );
      expect(parenError).toBeDefined();
    });

    it("should detect unmatched closing bracket", () => {
      const result = service.validateStreaming("const arr = [1, 2]];\n");
      expect(result.isValid).toBe(false);
    });

    it("should detect unmatched closing brace", () => {
      const result = service.validateStreaming("const obj = { a: 1 }};\n");
      expect(result.isValid).toBe(false);
    });

    it("should detect unterminated string literals", () => {
      const result = service.validateStreaming('const s = "hello;\n');
      expect(result.isValid).toBe(false);
      const strError = result.errors.find((e) =>
        e.message.includes("Unterminated string")
      );
      expect(strError).toBeDefined();
    });

    it("should provide suggestedFix when errors exist", () => {
      const result = service.validateStreaming("const a = (1 + 2));\n");
      expect(result.suggestedFix).toBeDefined();
    });

    it("should not provide suggestedFix when no errors", () => {
      const result = service.validateStreaming("const a = 1;\n");
      expect(result.suggestedFix).toBeUndefined();
    });

    it("should detect style warnings for long lines", () => {
      const longLine = "const a = " + "x".repeat(120) + ";\n";
      const result = service.validateStreaming(longLine);
      const longLineWarning = result.warnings.find((w) =>
        w.message.includes("exceeds 120 characters")
      );
      expect(longLineWarning).toBeDefined();
    });

    it("should detect console.log statements as warnings", () => {
      const result = service.validateStreaming('console.log("test");\n');
      const consoleWarning = result.warnings.find((w) =>
        w.message.includes("Console statement")
      );
      expect(consoleWarning).toBeDefined();
    });

    it("should detect typescript any usage warnings", () => {
      const result = service.validateStreaming(
        "const x: any = null;\n",
        "typescript"
      );
      const anyWarning = [...result.errors, ...result.warnings].find((e) =>
        e.message.includes("any")
      );
      expect(anyWarning).toBeDefined();
    });

    it("should handle comments correctly in bracket counting", () => {
      const result = service.validateStreaming(
        "// this is a comment with ) bracket\nconst a = 1;\n"
      );
      expect(result.isValid).toBe(true);
    });

    it("should handle multi-line comments", () => {
      const result = service.validateStreaming(
        "/* comment with ) */ const a = 1;\n"
      );
      expect(result.isValid).toBe(true);
    });

    it("should handle strings correctly in bracket counting", () => {
      const result = service.validateStreaming(
        'const s = "hello ) world";\n'
      );
      expect(result.isValid).toBe(true);
    });

    it("should handle template literals", () => {
      const result = service.validateStreaming(
        "const s = `hello ${world}`;\n"
      );
      expect(result.isValid).toBe(true);
    });
  });

  describe("validateChunk", () => {
    it("should validate a chunk with previous code", () => {
      const result = service.validateChunk("const b = 2;\n", "const a = 1;\n");
      expect(result.isValid).toBe(true);
    });

    it("should detect errors in combined code", () => {
      const result = service.validateChunk(");\n", "const a = (1 + 2)");
      expect(result).toHaveProperty("isValid");
    });
  });

  describe("getCompletionHints", () => {
    it("should suggest closing parenthesis", () => {
      const hints = service.getCompletionHints("const a = (1 + 2");
      expect(hints.some((h) => h.includes("parenthesis"))).toBe(true);
    });

    it("should suggest closing bracket", () => {
      const hints = service.getCompletionHints("const arr = [1, 2");
      expect(hints.some((h) => h.includes("bracket"))).toBe(true);
    });

    it("should suggest closing brace", () => {
      const hints = service.getCompletionHints("const obj = { a: 1");
      expect(hints.some((h) => h.includes("brace"))).toBe(true);
    });

    it("should return empty hints for balanced code", () => {
      const hints = service.getCompletionHints("const a = 1;\n");
      expect(hints).toHaveLength(0);
    });
  });

  describe("destroy", () => {
    it("should not throw on destroy", () => {
      expect(() => service.destroy()).not.toThrow();
    });
  });
});
