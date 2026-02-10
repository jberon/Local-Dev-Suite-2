import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../../db", () => ({ db: null }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/service-registry", () => ({
  serviceRegistry: { register: vi.fn(), unregister: vi.fn() },
}));

import { outputParserService } from "../output-parser.service";

describe("OutputParserService", () => {
  describe("getInstance", () => {
    it("should return a defined instance", () => {
      expect(outputParserService).toBeDefined();
    });
  });

  describe("parse", () => {
    it("should parse simple text with high confidence", () => {
      const result = outputParserService.parse("Hello world.");
      expect(result.rawContent).toBe("Hello world.");
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.parseWarnings).toHaveLength(0);
    });

    it("should truncate output exceeding maxOutputLength", () => {
      const longText = "a".repeat(100);
      const result = outputParserService.parse(longText, { maxOutputLength: 50 });
      expect(result.parseWarnings.length).toBeGreaterThan(0);
      expect(result.parseWarnings[0]).toContain("truncated");
    });

    it("should extract code blocks", () => {
      const input = "Here is code:\n```typescript\nconst x = 1;\n```\nDone.";
      const result = outputParserService.parse(input);
      expect(result.extractedBlocks).toHaveLength(1);
      expect(result.extractedBlocks[0].language).toBe("typescript");
      expect(result.extractedBlocks[0].content).toContain("const x = 1;");
    });

    it("should skip code block extraction when disabled", () => {
      const input = "```js\ncode\n```";
      const result = outputParserService.parse(input, { extractCodeBlocks: false });
      expect(result.extractedBlocks).toHaveLength(0);
    });

    it("should detect truncation", () => {
      const input = "Some text with unclosed\n```typescript\nconst x = 1;";
      const result = outputParserService.parse(input);
      expect(result.truncationDetected).toBe(true);
    });

    it("should skip truncation detection when disabled", () => {
      const input = "Some text ending abruptly with a";
      const result = outputParserService.parse(input, { detectTruncation: false });
      expect(result.truncationDetected).toBe(false);
    });

    it("should clean artifacts", () => {
      const input = "Hello <|endoftext|> world.";
      const result = outputParserService.parse(input);
      expect(result.artifactsRemoved.length).toBeGreaterThan(0);
      expect(result.plainText).not.toContain("<|endoftext|>");
    });

    it("should skip artifact cleaning when disabled", () => {
      const input = "Hello <|endoftext|> world.";
      const result = outputParserService.parse(input, { cleanArtifacts: false });
      expect(result.artifactsRemoved).toHaveLength(0);
    });

    it("should validate JSON blocks", () => {
      const input = 'Here is data: {"key": "value"}';
      const result = outputParserService.parse(input);
      expect(result.jsonBlocks.length).toBeGreaterThanOrEqual(1);
      const valid = result.jsonBlocks.find(j => j.isValid);
      expect(valid).toBeDefined();
    });

    it("should skip JSON validation when disabled", () => {
      const input = '{"key": "value"}';
      const result = outputParserService.parse(input, { validateJson: false });
      expect(result.jsonBlocks).toHaveLength(0);
    });
  });

  describe("cleanArtifacts", () => {
    it("should remove end-of-sequence tokens", () => {
      const result = outputParserService.cleanArtifacts("Hello <|im_end|> world <|endoftext|>");
      expect(result.cleaned).not.toContain("<|im_end|>");
      expect(result.cleaned).not.toContain("<|endoftext|>");
      expect(result.removed.length).toBeGreaterThan(0);
    });

    it("should remove role prefixes", () => {
      const result = outputParserService.cleanArtifacts("Assistant: Hello there\nUser: Hi");
      expect(result.removed).toContain("role prefixes");
    });

    it("should remove repeated token sequences", () => {
      const result = outputParserService.cleanArtifacts("word word word word");
      expect(result.removed.some(r => r.includes("repeated"))).toBe(true);
    });

    it("should remove excessive markdown separators", () => {
      const result = outputParserService.cleanArtifacts("text\n---\n---\n---\nmore");
      expect(result.removed.some(r => r.includes("excessive"))).toBe(true);
    });

    it("should handle clean text without artifacts", () => {
      const result = outputParserService.cleanArtifacts("This is clean text.");
      expect(result.removed).toHaveLength(0);
      expect(result.cleaned).toBe("This is clean text.");
    });
  });

  describe("extractCodeBlocks", () => {
    it("should extract multiple code blocks", () => {
      const input = "```js\nconst a = 1;\n```\nSome text\n```css\nbody {}\n```";
      const result = outputParserService.extractCodeBlocks(input);
      expect(result.blocks).toHaveLength(2);
      expect(result.blocks[0].language).toBe("js");
      expect(result.blocks[1].language).toBe("css");
    });

    it("should detect incomplete code blocks", () => {
      const input = "```typescript\nfunction test() {\n```";
      const result = outputParserService.extractCodeBlocks(input);
      expect(result.blocks).toHaveLength(1);
      expect(result.blocks[0].isComplete).toBe(false);
    });

    it("should return plain text with code blocks removed", () => {
      const input = "Before\n```js\ncode\n```\nAfter";
      const result = outputParserService.extractCodeBlocks(input);
      expect(result.plainText).toContain("Before");
      expect(result.plainText).toContain("After");
      expect(result.plainText).not.toContain("```");
    });

    it("should default language to text when none specified", () => {
      const input = "```\nsome code\n```";
      const result = outputParserService.extractCodeBlocks(input);
      expect(result.blocks[0].language).toBe("text");
    });
  });

  describe("validateJsonBlocks", () => {
    it("should validate correct JSON", () => {
      const result = outputParserService.validateJsonBlocks('Look: {"name": "test"}');
      const valid = result.find(j => j.isValid);
      expect(valid).toBeDefined();
      expect(valid!.parsed).toEqual({ name: "test" });
    });

    it("should handle JSON arrays", () => {
      const result = outputParserService.validateJsonBlocks('[1, 2, 3]');
      const valid = result.find(j => j.isValid);
      expect(valid).toBeDefined();
      expect(valid!.parsed).toEqual([1, 2, 3]);
    });

    it("should attempt to fix trailing commas", () => {
      const result = outputParserService.validateJsonBlocks('{"a": 1,}');
      const valid = result.find(j => j.isValid);
      expect(valid).toBeDefined();
    });

    it("should mark truly invalid JSON as invalid", () => {
      const result = outputParserService.validateJsonBlocks('{invalid json here}');
      const invalid = result.find(j => !j.isValid);
      expect(invalid).toBeDefined();
    });
  });

  describe("detectTruncation", () => {
    it("should detect unclosed code fences", () => {
      const result = outputParserService.detectTruncation("```js\ncode here", []);
      expect(result).toBe(true);
    });

    it("should detect incomplete code blocks", () => {
      const blocks = [{ language: "js", content: "function() {", startIndex: 0, endIndex: 10, isComplete: false }];
      const result = outputParserService.detectTruncation("complete text.", blocks);
      expect(result).toBe(true);
    });

    it("should detect unbalanced brackets", () => {
      const result = outputParserService.detectTruncation("function test() { if (true) {", []);
      expect(result).toBe(true);
    });

    it("should return false for well-formed text", () => {
      const result = outputParserService.detectTruncation("This is complete.", []);
      expect(result).toBe(false);
    });

    it("should return false for empty text", () => {
      const result = outputParserService.detectTruncation("", []);
      expect(result).toBe(false);
    });
  });

  describe("repairTruncatedCode", () => {
    it("should close unclosed strings", () => {
      const result = outputParserService.repairTruncatedCode('const x = "hello', "js");
      expect(result).toContain('"');
    });

    it("should close unclosed brackets", () => {
      const result = outputParserService.repairTruncatedCode("function test() {", "js");
      expect(result).toContain("}");
    });

    it("should close unclosed parentheses", () => {
      const result = outputParserService.repairTruncatedCode("console.log(hello", "js");
      expect(result).toContain(")");
    });

    it("should close unclosed JSX tags for tsx/jsx", () => {
      const result = outputParserService.repairTruncatedCode("<div><span>hello", "tsx");
      expect(result).toContain("</span>");
      expect(result).toContain("</div>");
    });

    it("should not modify JSX for non-JSX languages", () => {
      const result = outputParserService.repairTruncatedCode("<div>test", "python");
      expect(result).not.toContain("</div>");
    });
  });

  describe("computeConfidence", () => {
    it("should return 1.0 for perfect output", () => {
      const output = {
        rawContent: "test",
        extractedBlocks: [],
        jsonBlocks: [],
        plainText: "test",
        truncationDetected: false,
        artifactsRemoved: [],
        confidence: 0,
        parseWarnings: [],
      };
      const result = outputParserService.computeConfidence(output);
      expect(result).toBe(1.0);
    });

    it("should reduce confidence for truncation", () => {
      const output = {
        rawContent: "test",
        extractedBlocks: [],
        jsonBlocks: [],
        plainText: "test",
        truncationDetected: true,
        artifactsRemoved: [],
        confidence: 0,
        parseWarnings: [],
      };
      const result = outputParserService.computeConfidence(output);
      expect(result).toBeLessThan(1.0);
    });

    it("should reduce confidence for artifacts", () => {
      const output = {
        rawContent: "test",
        extractedBlocks: [],
        jsonBlocks: [],
        plainText: "test",
        truncationDetected: false,
        artifactsRemoved: ["artifact1", "artifact2"],
        confidence: 0,
        parseWarnings: [],
      };
      const result = outputParserService.computeConfidence(output);
      expect(result).toBeLessThan(1.0);
    });

    it("should reduce confidence for invalid JSON blocks", () => {
      const output = {
        rawContent: "test",
        extractedBlocks: [],
        jsonBlocks: [{ raw: "{}", parsed: null, isValid: false, errors: ["err"] }],
        plainText: "test",
        truncationDetected: false,
        artifactsRemoved: [],
        confidence: 0,
        parseWarnings: [],
      };
      const result = outputParserService.computeConfidence(output);
      expect(result).toBeLessThan(1.0);
    });

    it("should not go below 0", () => {
      const output = {
        rawContent: "test",
        extractedBlocks: [
          { language: "js", content: "x", startIndex: 0, endIndex: 1, isComplete: false },
          { language: "js", content: "y", startIndex: 2, endIndex: 3, isComplete: false },
          { language: "js", content: "z", startIndex: 4, endIndex: 5, isComplete: false },
          { language: "js", content: "w", startIndex: 6, endIndex: 7, isComplete: false },
        ],
        jsonBlocks: [
          { raw: "{}", parsed: null, isValid: false, errors: ["err"] },
          { raw: "[]", parsed: null, isValid: false, errors: ["err"] },
        ],
        plainText: "test",
        truncationDetected: true,
        artifactsRemoved: ["a1", "a2", "a3", "a4", "a5"],
        confidence: 0,
        parseWarnings: [],
      };
      const result = outputParserService.computeConfidence(output);
      expect(result).toBe(0);
    });
  });

  describe("getStats", () => {
    it("should return zeroed stats initially", () => {
      const stats = outputParserService.getStats();
      expect(stats.totalParsed).toBeGreaterThanOrEqual(0);
    });

    it("should track stats after parsing", () => {
      outputParserService.parse("Hello world.");
      const stats = outputParserService.getStats();
      expect(stats.totalParsed).toBeGreaterThan(0);
    });
  });
});
