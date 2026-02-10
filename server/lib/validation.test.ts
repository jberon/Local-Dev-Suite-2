import { describe, it, expect, vi } from "vitest";
import {
  projectIdSchema,
  createProjectSchema,
  updateProjectSchema,
  llmSettingsSchema,
  generateRequestSchema,
  fileOperationSchema,
  versionSchema,
  validateBody,
  validateParams,
  validateQuery,
} from "./validation";
import { z } from "zod";
import { Request, Response, NextFunction } from "express";

function createMocks(overrides: { body?: any; params?: any; query?: any } = {}) {
  const req = {
    body: overrides.body ?? {},
    params: overrides.params ?? {},
    query: overrides.query ?? {},
  } as unknown as Request;
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;
  const next = vi.fn() as NextFunction;
  return { req, res, next };
}

describe("projectIdSchema", () => {
  it("accepts a valid UUID", () => {
    const result = projectIdSchema.safeParse({ id: "550e8400-e29b-41d4-a716-446655440000" });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid UUID", () => {
    const result = projectIdSchema.safeParse({ id: "not-a-uuid" });
    expect(result.success).toBe(false);
  });
});

describe("createProjectSchema", () => {
  it("accepts valid name", () => {
    expect(createProjectSchema.safeParse({ name: "My Project" }).success).toBe(true);
  });

  it("rejects empty name", () => {
    expect(createProjectSchema.safeParse({ name: "" }).success).toBe(false);
  });

  it("rejects name over 100 chars", () => {
    expect(createProjectSchema.safeParse({ name: "a".repeat(101) }).success).toBe(false);
  });
});

describe("updateProjectSchema", () => {
  it("accepts empty object", () => {
    expect(updateProjectSchema.safeParse({}).success).toBe(true);
  });

  it("accepts partial fields", () => {
    expect(updateProjectSchema.safeParse({ name: "Updated" }).success).toBe(true);
    expect(updateProjectSchema.safeParse({ generatedCode: "code" }).success).toBe(true);
  });

  it("rejects name shorter than 1", () => {
    expect(updateProjectSchema.safeParse({ name: "" }).success).toBe(false);
  });

  it("rejects name over 100 chars", () => {
    expect(updateProjectSchema.safeParse({ name: "a".repeat(101) }).success).toBe(false);
  });
});

describe("llmSettingsSchema", () => {
  it("accepts empty object", () => {
    expect(llmSettingsSchema.safeParse({}).success).toBe(true);
  });

  it("accepts valid settings", () => {
    const result = llmSettingsSchema.safeParse({
      endpoint: "http://localhost:1234/v1",
      model: "gpt-4",
      temperature: 0.7,
      useDualModels: true,
      plannerModel: "m1",
      builderModel: "m2",
      plannerTemperature: 0.5,
      builderTemperature: 1.0,
      webSearchEnabled: false,
      serperApiKey: "key123",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid endpoint URL", () => {
    expect(llmSettingsSchema.safeParse({ endpoint: "not-a-url" }).success).toBe(false);
  });

  it("rejects temperature out of range", () => {
    expect(llmSettingsSchema.safeParse({ temperature: -1 }).success).toBe(false);
    expect(llmSettingsSchema.safeParse({ temperature: 3 }).success).toBe(false);
  });

  it("rejects planner/builder temperature out of range", () => {
    expect(llmSettingsSchema.safeParse({ plannerTemperature: -0.1 }).success).toBe(false);
    expect(llmSettingsSchema.safeParse({ builderTemperature: 2.1 }).success).toBe(false);
  });
});

describe("generateRequestSchema", () => {
  it("accepts valid request", () => {
    const result = generateRequestSchema.safeParse({ prompt: "Build a todo app" });
    expect(result.success).toBe(true);
  });

  it("rejects empty prompt", () => {
    expect(generateRequestSchema.safeParse({ prompt: "" }).success).toBe(false);
  });

  it("rejects prompt over 10000 chars", () => {
    expect(generateRequestSchema.safeParse({ prompt: "a".repeat(10001) }).success).toBe(false);
  });

  it("rejects invalid projectId", () => {
    expect(
      generateRequestSchema.safeParse({ prompt: "test", projectId: "not-uuid" }).success
    ).toBe(false);
  });

  it("accepts optional fields", () => {
    const result = generateRequestSchema.safeParse({
      prompt: "test",
      existingCode: "const x = 1;",
      projectId: "550e8400-e29b-41d4-a716-446655440000",
      settings: { model: "gpt-4" },
    });
    expect(result.success).toBe(true);
  });
});

describe("fileOperationSchema", () => {
  it("accepts valid path", () => {
    expect(fileOperationSchema.safeParse({ path: "src/index.ts" }).success).toBe(true);
  });

  it("accepts path with content", () => {
    expect(fileOperationSchema.safeParse({ path: "a.ts", content: "hello" }).success).toBe(true);
  });

  it("rejects empty path", () => {
    expect(fileOperationSchema.safeParse({ path: "" }).success).toBe(false);
  });

  it("rejects path over 500 chars", () => {
    expect(fileOperationSchema.safeParse({ path: "a".repeat(501) }).success).toBe(false);
  });
});

describe("versionSchema", () => {
  it("accepts valid version", () => {
    expect(versionSchema.safeParse({ name: "v1.0" }).success).toBe(true);
  });

  it("accepts with description", () => {
    expect(versionSchema.safeParse({ name: "v1", description: "Initial" }).success).toBe(true);
  });

  it("rejects empty name", () => {
    expect(versionSchema.safeParse({ name: "" }).success).toBe(false);
  });

  it("rejects name over 100 chars", () => {
    expect(versionSchema.safeParse({ name: "a".repeat(101) }).success).toBe(false);
  });

  it("rejects description over 500 chars", () => {
    expect(versionSchema.safeParse({ name: "v1", description: "a".repeat(501) }).success).toBe(false);
  });
});

describe("validateBody", () => {
  const schema = z.object({ name: z.string().min(1) });

  it("calls next on valid body", () => {
    const middleware = validateBody(schema);
    const { req, res, next } = createMocks({ body: { name: "test" } });

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.body).toEqual({ name: "test" });
  });

  it("returns 400 on invalid body", () => {
    const middleware = validateBody(schema);
    const { req, res, next } = createMocks({ body: { name: "" } });

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: "Validation failed",
        details: expect.arrayContaining([
          expect.objectContaining({ path: "name" }),
        ]),
      })
    );
  });

  it("strips unknown fields from body", () => {
    const middleware = validateBody(schema);
    const { req, res, next } = createMocks({ body: { name: "test", extra: "field" } });

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.body).toEqual({ name: "test" });
  });
});

describe("validateParams", () => {
  const schema = z.object({ id: z.string().uuid() });

  it("calls next on valid params", () => {
    const middleware = validateParams(schema);
    const { req, res, next } = createMocks({
      params: { id: "550e8400-e29b-41d4-a716-446655440000" },
    });

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it("returns 400 on invalid params", () => {
    const middleware = validateParams(schema);
    const { req, res, next } = createMocks({ params: { id: "bad" } });

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: "Invalid parameters" })
    );
  });
});

describe("validateQuery", () => {
  const schema = z.object({ page: z.string().optional() });

  it("calls next on valid query", () => {
    const middleware = validateQuery(schema);
    const { req, res, next } = createMocks({ query: { page: "1" } });

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it("returns 400 on invalid query", () => {
    const strictSchema = z.object({ page: z.coerce.number().min(1) });
    const middleware = validateQuery(strictSchema);
    const { req, res, next } = createMocks({ query: { page: "0" } });

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: "Invalid query parameters" })
    );
  });
});
