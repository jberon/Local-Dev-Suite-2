import { describe, it, expect } from "vitest";
import {
  taskSchema,
  planResponseSchema,
  businessCaseFeatureSchema,
  businessCaseResponseSchema,
  specialistSchema,
  specialistAnalysisResponseSchema,
  diagnosisResponseSchema,
  validateLLMResponse,
  extractAndValidateJSON,
} from "./llm-schemas";
import { z } from "zod";

describe("taskSchema", () => {
  it("parses valid task with all fields", () => {
    const result = taskSchema.parse({
      id: "1",
      title: "Build",
      description: "Build the app",
      type: "build",
    });
    expect(result.id).toBe("1");
    expect(result.type).toBe("build");
  });

  it("all fields are optional", () => {
    const result = taskSchema.parse({});
    expect(result).toEqual({});
  });

  it("validates type enum", () => {
    const result = taskSchema.safeParse({ type: "invalid" });
    expect(result.success).toBe(false);
  });

  it("accepts all valid types", () => {
    for (const t of ["plan", "build", "fix", "search", "validate"]) {
      expect(taskSchema.parse({ type: t }).type).toBe(t);
    }
  });
});

describe("planResponseSchema", () => {
  it("parses valid plan", () => {
    const result = planResponseSchema.parse({
      summary: "A plan",
      architecture: "monolith",
      searchNeeded: true,
      searchQueries: ["how to"],
      tasks: [{ id: "1", title: "Setup" }],
    });
    expect(result.summary).toBe("A plan");
    expect(result.searchNeeded).toBe(true);
  });

  it("all fields optional", () => {
    const result = planResponseSchema.parse({});
    expect(result).toEqual({});
  });
});

describe("businessCaseFeatureSchema", () => {
  it("parses valid feature", () => {
    const result = businessCaseFeatureSchema.parse({
      name: "Auth",
      description: "User authentication",
      priority: "must-have",
    });
    expect(result.name).toBe("Auth");
    expect(result.priority).toBe("must-have");
  });

  it("priority is optional", () => {
    const result = businessCaseFeatureSchema.parse({
      name: "X",
      description: "Y",
    });
    expect(result.priority).toBeUndefined();
  });

  it("validates priority enum", () => {
    const result = businessCaseFeatureSchema.safeParse({
      name: "X",
      description: "Y",
      priority: "invalid",
    });
    expect(result.success).toBe(false);
  });
});

describe("businessCaseResponseSchema", () => {
  it("parses full business case", () => {
    const result = businessCaseResponseSchema.parse({
      appName: "MyApp",
      tagline: "Best app",
      problemStatement: "Problem",
      targetAudience: "Devs",
      valueProposition: "Value",
      industry: "Tech",
      competitors: ["A"],
      differentiators: ["B"],
      coreFeatures: [{ name: "F1", description: "D1" }],
      futureFeatures: ["F2"],
      techStack: ["React"],
      monetization: "SaaS",
      pricingModel: "Freemium",
    });
    expect(result.appName).toBe("MyApp");
  });

  it("all fields optional", () => {
    const result = businessCaseResponseSchema.parse({});
    expect(result).toEqual({});
  });
});

describe("specialistSchema", () => {
  it("parses valid specialist", () => {
    const result = specialistSchema.parse({
      name: "Alice",
      title: "Engineer",
      expertise: ["React"],
      personality: "Analytical",
      catchphrase: "Let's build",
      reasoning: "Good fit",
    });
    expect(result.name).toBe("Alice");
  });

  it("only name and title required", () => {
    const result = specialistSchema.parse({ name: "Bob", title: "Designer" });
    expect(result.expertise).toBeUndefined();
  });
});

describe("specialistAnalysisResponseSchema", () => {
  it("parses valid analysis", () => {
    const result = specialistAnalysisResponseSchema.parse({
      needsSpecialists: true,
      specialists: [{ name: "A", title: "B" }],
      teamStrategy: "Divide and conquer",
    });
    expect(result.needsSpecialists).toBe(true);
  });

  it("needsSpecialists is required", () => {
    const result = specialistAnalysisResponseSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});

describe("diagnosisResponseSchema", () => {
  it("parses valid diagnosis", () => {
    const result = diagnosisResponseSchema.parse({
      errors: [{ cause: "Null ref", fix: "Add check", designFlaw: "Missing validation" }],
      summary: "Found issues",
    });
    expect(result.errors).toHaveLength(1);
  });

  it("all fields optional", () => {
    const result = diagnosisResponseSchema.parse({});
    expect(result).toEqual({});
  });

  it("designFlaw is optional in error entries", () => {
    const result = diagnosisResponseSchema.parse({
      errors: [{ cause: "Bug", fix: "Fix it" }],
    });
    expect(result.errors![0].designFlaw).toBeUndefined();
  });
});

describe("validateLLMResponse", () => {
  const schema = z.object({ name: z.string(), age: z.number() });

  it("returns success for valid data", () => {
    const result = validateLLMResponse({ name: "Alice", age: 30 }, schema);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Alice");
    }
  });

  it("returns error for invalid data", () => {
    const result = validateLLMResponse({ name: 123 }, schema);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain("name");
    }
  });

  it("returns fallback when provided and validation fails", () => {
    const fallback = { name: "default", age: 0 };
    const result = validateLLMResponse({ name: 123 }, schema, fallback);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fallback).toEqual(fallback);
    }
  });

  it("does not include fallback when not provided", () => {
    const result = validateLLMResponse({ name: 123 }, schema);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fallback).toBeUndefined();
    }
  });

  it("formats multiple errors with path", () => {
    const result = validateLLMResponse({}, schema);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain("name");
      expect(result.error).toContain("age");
    }
  });
});

describe("extractAndValidateJSON", () => {
  const schema = z.object({ value: z.number() });

  it("extracts from ```json code fence", () => {
    const text = 'Here:\n```json\n{"value": 42}\n```\nDone';
    const result = extractAndValidateJSON(text, schema);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.value).toBe(42);
    }
  });

  it("extracts from ``` code fence without json label", () => {
    const text = '```\n{"value": 7}\n```';
    const result = extractAndValidateJSON(text, schema);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.value).toBe(7);
    }
  });

  it("extracts bare JSON object", () => {
    const text = 'Result: {"value": 99}';
    const result = extractAndValidateJSON(text, schema);
    expect(result.success).toBe(true);
  });

  it("extracts JSON array", () => {
    const arrSchema = z.array(z.number());
    const text = "Here: [1, 2, 3]";
    const result = extractAndValidateJSON(text, arrSchema);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual([1, 2, 3]);
    }
  });

  it("fails on invalid JSON syntax", () => {
    const result = extractAndValidateJSON("{broken json", schema);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain("JSON parse error");
    }
  });

  it("fails when JSON doesn't match schema", () => {
    const text = '{"value": "not a number"}';
    const result = extractAndValidateJSON(text, schema);
    expect(result.success).toBe(false);
  });

  it("handles text with no extractable JSON", () => {
    const result = extractAndValidateJSON("just text no brackets", schema);
    expect(result.success).toBe(false);
  });

  it("handles non-SyntaxError exceptions", () => {
    const throwSchema = z.object({}).transform(() => {
      throw new TypeError("custom error");
    });
    const result = extractAndValidateJSON("{}", throwSchema as any);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain("custom error");
    }
  });
});
