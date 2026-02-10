import { describe, it, expect } from "vitest";
import {
  llmTaskSchema,
  llmPlanResponseSchema,
  llmCodeBlockSchema,
  llmBuildResponseSchema,
  llmReviewResponseSchema,
  llmRefineResponseSchema,
  llmQuestionResponseSchema,
  extractJSON,
  safeParseJSON,
  parsePlanResponse,
  parseReviewResponse,
  parseRefineResponse,
} from "./llm-response-schemas";
import { z } from "zod";

describe("extractJSON", () => {
  it("extracts JSON object from text", () => {
    const result = extractJSON('Some text {"key": "value"} more text');
    expect(result).toBe('{"key": "value"}');
  });

  it("extracts nested JSON", () => {
    const result = extractJSON('prefix {"a": {"b": 1}} suffix');
    expect(result).toBe('{"a": {"b": 1}}');
  });

  it("returns null for no JSON", () => {
    expect(extractJSON("no json here")).toBeNull();
  });

  it("returns null for empty string", () => {
    expect(extractJSON("")).toBeNull();
  });
});

describe("safeParseJSON", () => {
  const simpleSchema = z.object({ name: z.string() });

  it("parses valid JSON matching schema", () => {
    const result = safeParseJSON('{"name": "test"}', simpleSchema);
    expect(result.success).toBe(true);
    expect(result.data).toEqual({ name: "test" });
  });

  it("extracts JSON from surrounding text", () => {
    const result = safeParseJSON('Here is the result: {"name": "extracted"}', simpleSchema);
    expect(result.success).toBe(true);
    expect(result.data?.name).toBe("extracted");
  });

  it("fails when no JSON found", () => {
    const result = safeParseJSON("just plain text", simpleSchema);
    expect(result.success).toBe(false);
    expect(result.error).toContain("No JSON object found");
  });

  it("fails on schema validation error", () => {
    const result = safeParseJSON('{"name": 123}', simpleSchema);
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
    expect(result.raw).toBeDefined();
  });

  it("fails on invalid JSON", () => {
    const result = safeParseJSON("{invalid json}", simpleSchema);
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it("skips extraction when extractFromText is false", () => {
    const result = safeParseJSON('{"name": "direct"}', simpleSchema, {
      extractFromText: false,
    });
    expect(result.success).toBe(true);
    expect(result.data?.name).toBe("direct");
  });

  it("fails with extractFromText false and bad JSON", () => {
    const result = safeParseJSON("not json", simpleSchema, {
      extractFromText: false,
    });
    expect(result.success).toBe(false);
  });
});

describe("llmTaskSchema", () => {
  it("parses valid task", () => {
    const result = llmTaskSchema.safeParse({
      id: "1",
      title: "Build UI",
      type: "build",
      status: "pending",
    });
    expect(result.success).toBe(true);
  });

  it("applies defaults for type and status", () => {
    const result = llmTaskSchema.parse({ id: "1", title: "Test" });
    expect(result.type).toBe("build");
    expect(result.status).toBe("pending");
  });

  it("accepts optional fields", () => {
    const result = llmTaskSchema.parse({
      id: "2",
      title: "Fix",
      description: "Fix a bug",
      fileTarget: "src/app.ts",
      dependencies: ["1"],
    });
    expect(result.description).toBe("Fix a bug");
    expect(result.fileTarget).toBe("src/app.ts");
    expect(result.dependencies).toEqual(["1"]);
  });
});

describe("llmPlanResponseSchema", () => {
  it("parses valid plan", () => {
    const result = llmPlanResponseSchema.safeParse({
      summary: "Build a todo app",
      tasks: [{ id: "1", title: "Setup" }],
    });
    expect(result.success).toBe(true);
  });

  it("applies defaults", () => {
    const result = llmPlanResponseSchema.parse({
      summary: "Plan",
      tasks: [],
    });
    expect(result.qualityProfile).toBe("demo");
    expect(result.searchNeeded).toBe(false);
  });
});

describe("llmCodeBlockSchema", () => {
  it("parses valid code block", () => {
    const result = llmCodeBlockSchema.safeParse({
      path: "src/app.ts",
      content: "console.log('hi')",
      type: "component",
    });
    expect(result.success).toBe(true);
  });

  it("type is optional", () => {
    const result = llmCodeBlockSchema.parse({
      path: "a.ts",
      content: "",
    });
    expect(result.type).toBeUndefined();
  });
});

describe("llmBuildResponseSchema", () => {
  it("parses response with files", () => {
    const result = llmBuildResponseSchema.parse({
      files: [{ path: "a.ts", content: "code" }],
      explanation: "Done",
    });
    expect(result.files).toHaveLength(1);
  });

  it("all fields optional", () => {
    const result = llmBuildResponseSchema.parse({});
    expect(result.files).toBeUndefined();
  });
});

describe("llmReviewResponseSchema", () => {
  it("parses full review", () => {
    const result = llmReviewResponseSchema.parse({
      summary: "Good code",
      strengths: ["Clean"],
      issues: [{ severity: "high", description: "Bug" }],
      recommendations: ["Add tests"],
    });
    expect(result.strengths).toHaveLength(1);
    expect(result.issues[0].severity).toBe("high");
  });

  it("applies defaults for arrays", () => {
    const result = llmReviewResponseSchema.parse({ summary: "OK" });
    expect(result.strengths).toEqual([]);
    expect(result.issues).toEqual([]);
    expect(result.recommendations).toEqual([]);
  });

  it("issue severity defaults to low", () => {
    const result = llmReviewResponseSchema.parse({
      summary: "OK",
      issues: [{ description: "Minor thing" }],
    });
    expect(result.issues[0].severity).toBe("low");
  });
});

describe("llmRefineResponseSchema", () => {
  it("parses valid refine response", () => {
    const result = llmRefineResponseSchema.parse({
      changes: [{ file: "a.ts", action: "modify", content: "new", reason: "fix" }],
      summary: "Fixed",
    });
    expect(result.changes).toHaveLength(1);
  });

  it("action must be valid enum", () => {
    const result = llmRefineResponseSchema.safeParse({
      changes: [{ file: "a.ts", action: "invalid" }],
    });
    expect(result.success).toBe(false);
  });
});

describe("llmQuestionResponseSchema", () => {
  it("parses valid question response", () => {
    const result = llmQuestionResponseSchema.parse({
      answer: "The answer is 42",
      followUp: ["Why?"],
      codeExample: "const x = 42;",
    });
    expect(result.answer).toBe("The answer is 42");
  });

  it("optional fields are optional", () => {
    const result = llmQuestionResponseSchema.parse({ answer: "Yes" });
    expect(result.followUp).toBeUndefined();
    expect(result.codeExample).toBeUndefined();
  });
});

describe("parsePlanResponse", () => {
  it("parses valid plan text", () => {
    const json = JSON.stringify({
      summary: "Build app",
      tasks: [{ id: "1", title: "Setup" }],
    });
    const result = parsePlanResponse(json);
    expect(result.success).toBe(true);
    expect(result.data?.summary).toBe("Build app");
    expect(result.data?.qualityProfile).toBe("demo");
    expect(result.data?.searchNeeded).toBe(false);
  });

  it("normalizes task defaults", () => {
    const json = JSON.stringify({
      summary: "Plan",
      tasks: [{ id: "1", title: "T" }],
    });
    const result = parsePlanResponse(json);
    expect(result.data?.tasks[0].type).toBe("build");
    expect(result.data?.tasks[0].status).toBe("pending");
  });

  it("preserves optional fields", () => {
    const json = JSON.stringify({
      summary: "Plan",
      architecture: "monolith",
      designNotes: "clean",
      stackProfile: "react",
      searchQueries: ["how to"],
      tasks: [
        {
          id: "1",
          title: "T",
          description: "desc",
          fileTarget: "a.ts",
          dependencies: ["0"],
        },
      ],
    });
    const result = parsePlanResponse(json);
    expect(result.data?.architecture).toBe("monolith");
    expect(result.data?.designNotes).toBe("clean");
    expect(result.data?.tasks[0].dependencies).toEqual(["0"]);
  });

  it("fails on invalid input", () => {
    const result = parsePlanResponse("not json at all");
    expect(result.success).toBe(false);
  });

  it("handles empty tasks array", () => {
    const json = JSON.stringify({ summary: "Empty", tasks: [] });
    const result = parsePlanResponse(json);
    expect(result.success).toBe(true);
    expect(result.data?.tasks).toEqual([]);
  });
});

describe("parseReviewResponse", () => {
  it("parses valid review text", () => {
    const json = JSON.stringify({
      summary: "Good",
      strengths: ["clean code"],
      issues: [{ description: "minor bug", file: "a.ts" }],
      recommendations: ["add tests"],
    });
    const result = parseReviewResponse(json);
    expect(result.success).toBe(true);
    expect(result.data?.strengths).toEqual(["clean code"]);
    expect(result.data?.issues[0].severity).toBe("low");
  });

  it("applies defaults for missing arrays", () => {
    const json = JSON.stringify({ summary: "OK" });
    const result = parseReviewResponse(json);
    expect(result.success).toBe(true);
    expect(result.data?.strengths).toEqual([]);
    expect(result.data?.issues).toEqual([]);
    expect(result.data?.recommendations).toEqual([]);
  });

  it("fails on invalid text", () => {
    const result = parseReviewResponse("garbage");
    expect(result.success).toBe(false);
  });
});

describe("parseRefineResponse", () => {
  it("parses valid refine text", () => {
    const json = JSON.stringify({
      changes: [{ file: "a.ts", action: "modify", content: "new" }],
      summary: "Done",
    });
    const result = parseRefineResponse(json);
    expect(result.success).toBe(true);
    expect(result.data?.changes).toHaveLength(1);
  });

  it("fails on invalid text", () => {
    const result = parseRefineResponse("no json");
    expect(result.success).toBe(false);
  });
});
