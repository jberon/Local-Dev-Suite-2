import { describe, it, expect, vi } from "vitest";
import { safeParseJSON } from "../json-parser";
import { z } from "zod";

vi.mock("../../../lib/logger", () => ({
  logger: {
    warn: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("../../../lib/errors", () => ({
  getErrorMessage: vi.fn((e: unknown) => (e instanceof Error ? e.message : String(e))),
}));

describe("safeParseJSON", () => {
  it("parses plain JSON string", () => {
    const result = safeParseJSON('{"key": "value"}');
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ key: "value" });
    }
  });

  it("parses JSON from markdown code block with json tag", () => {
    const text = 'Some text\n```json\n{"key": "value"}\n```\nMore text';
    const result = safeParseJSON(text);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ key: "value" });
    }
  });

  it("parses JSON from markdown code block without tag", () => {
    const text = '```\n{"key": "value"}\n```';
    const result = safeParseJSON(text);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ key: "value" });
    }
  });

  it("parses JSON from embedded object in text", () => {
    const text = 'Here is the plan: {"summary": "test"}';
    const result = safeParseJSON(text);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ summary: "test" });
    }
  });

  it("parses JSON arrays", () => {
    const result = safeParseJSON("[1, 2, 3]");
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual([1, 2, 3]);
    }
  });

  it("validates against a zod schema", () => {
    const schema = z.object({ name: z.string(), age: z.number() });
    const result = safeParseJSON('{"name": "Alice", "age": 30}', schema);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ name: "Alice", age: 30 });
    }
  });

  it("returns error when schema validation fails", () => {
    const schema = z.object({ name: z.string(), age: z.number() });
    const result = safeParseJSON('{"name": "Alice", "age": "thirty"}', schema);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain("Schema validation failed");
    }
  });

  it("returns error for invalid JSON without fallback", () => {
    const result = safeParseJSON("not json at all");
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain("JSON parse error");
    }
  });

  it("uses fallback when JSON parsing fails", () => {
    const fallback = { default: true };
    const result = safeParseJSON("not json", undefined, fallback);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual(fallback);
    }
  });

  it("uses fallback with null value", () => {
    const result = safeParseJSON("not json", undefined, null);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBeNull();
    }
  });

  it("returns parsed data without schema when no schema provided", () => {
    const result = safeParseJSON<{ items: number[] }>('{"items": [1,2,3]}');
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.items).toEqual([1, 2, 3]);
    }
  });

  it("prefers json code block over raw object in text", () => {
    const text = 'prefix {"wrong": true}\n```json\n{"correct": true}\n```';
    const result = safeParseJSON(text);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ correct: true });
    }
  });
});
