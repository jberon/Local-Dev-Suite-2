import { describe, it, expect } from "vitest";

import {
  messageAttachmentSchema,
  messageActionSchema,
  messageSchema,
  dataFieldSchema,
  dataEntitySchema,
  dataModelSchema,
  generatedFileSchema,
  validationResultSchema,
  generationMetricsSchema,
  planStepSchema,
  planSchema,
  projectSchema,
  insertProjectSchema,
  llmSettingsSchema,
  modelConfigSchema,
  dualModelSettingsSchema,
  productionModulesSchema,
  productionTemplateSchema,
  sseEventBaseSchema,
  ssePhaseChangeEventSchema,
  sseThinkingEventSchema,
  sseCodeChunkEventSchema,
  sseCompleteEventSchema,
  sseErrorEventSchema,
  llmProviderConfigSchema,
  queueTelemetrySchema,
  estimateTokens,
  CONTEXT_LIMITS,
  CONTEXT_ALLOCATION,
  MODEL_PRESETS,
  RECOMMENDED_PAIRINGS,
  getModelPreset,
  detectModelRole,
  getOptimalTemperature,
  projects,
  analyticsEvents,
  feedbacks,
  insights,
  projectVersions,
  analyticsEventSchema,
  feedbackSchema,
  insightSchema,
  insertProjectDbSchema,
  insertAnalyticsEventSchema,
  insertFeedbackSchema,
  dreamTeamPersonaSchema,
  dreamTeamSettingsSchema,
  dreamTeamMessageSchema,
  dreamTeamDiscussionSchema,
  defaultDreamTeamPersonas,
  CORE_DREAM_TEAM,
  teamMemberRoleSchema,
  dreamTeamMemberSchema,
  activityLogEntrySchema,
  businessCaseSchema,
  projectReadmeSchema,
  projectTeamSchema,
  dreamTeamMembers,
  activityLogs,
  businessCases,
  projectReadmes,
  projectTeams,
  agentJobs,
  projectFilesSchema,
  projectFiles,
  generationChunkSchema,
  generationPipelineSchema,
  codeIndexSchema,
  budgetStatusSchema,
  projectBudgetSchema,
} from "../schema";

describe("core schemas", () => {
  it("messageAttachmentSchema validates correct data", () => {
    const valid = { id: "1", name: "file.png", type: "image/png", size: 1024 };
    expect(messageAttachmentSchema.parse(valid)).toEqual(valid);
  });

  it("messageAttachmentSchema rejects missing fields", () => {
    expect(() => messageAttachmentSchema.parse({ id: "1" })).toThrow();
  });

  it("messageActionSchema validates correct data", () => {
    const valid = { id: "1", type: "terminal" };
    expect(messageActionSchema.parse(valid)).toEqual(valid);
  });

  it("messageActionSchema rejects invalid type", () => {
    expect(() => messageActionSchema.parse({ id: "1", type: "invalid_type" })).toThrow();
  });

  it("messageSchema validates correct data", () => {
    const valid = { id: "1", role: "user", content: "hello", timestamp: 123456 };
    expect(messageSchema.parse(valid)).toEqual(valid);
  });

  it("messageSchema rejects invalid role", () => {
    expect(() => messageSchema.parse({ id: "1", role: "admin", content: "hi", timestamp: 1 })).toThrow();
  });

  it("dataFieldSchema validates correct data", () => {
    const valid = { id: "1", name: "email", type: "email", required: true };
    expect(dataFieldSchema.parse(valid)).toEqual(valid);
  });

  it("generatedFileSchema validates correct data", () => {
    const valid = { path: "src/index.ts", content: "export default {}" };
    expect(generatedFileSchema.parse(valid)).toEqual(valid);
  });

  it("validationResultSchema validates correct data", () => {
    const valid = { valid: true, errors: [], warnings: [] };
    expect(validationResultSchema.parse(valid)).toEqual(valid);
  });

  it("generationMetricsSchema applies defaults", () => {
    const result = generationMetricsSchema.parse({
      startTime: 1000, promptLength: 100, status: "pending",
    });
    expect(result.retryCount).toBe(0);
  });

  it("planStepSchema applies default status", () => {
    const result = planStepSchema.parse({
      id: "1", title: "Step", description: "Do stuff", type: "architecture",
    });
    expect(result.status).toBe("pending");
  });
});

describe("llmSettingsSchema", () => {
  it("applies defaults", () => {
    const result = llmSettingsSchema.parse({});
    expect(result.endpoint).toBe("http://localhost:1234/v1");
    expect(result.temperature).toBe(0.7);
    expect(result.useDualModels).toBe(true);
  });
});

describe("dualModelSettingsSchema", () => {
  it("applies defaults", () => {
    const result = dualModelSettingsSchema.parse({});
    expect(result.mode).toBe("auto");
    expect(result.planner.temperature).toBe(0.3);
    expect(result.builder.temperature).toBe(0.5);
  });
});

describe("productionModulesSchema", () => {
  it("defaults all modules to false", () => {
    const result = productionModulesSchema.parse({});
    expect(result.authentication).toBe(false);
    expect(result.testing).toBe(false);
    expect(result.docker).toBe(false);
  });
});

describe("SSE event schemas", () => {
  it("ssePhaseChangeEventSchema validates", () => {
    const valid = { type: "phase_change", phase: "planning", message: "Starting" };
    expect(ssePhaseChangeEventSchema.parse(valid).type).toBe("phase_change");
  });

  it("sseThinkingEventSchema validates", () => {
    const valid = { type: "thinking", model: "planner", content: "analyzing..." };
    expect(sseThinkingEventSchema.parse(valid)).toBeTruthy();
  });

  it("sseCodeChunkEventSchema validates", () => {
    const valid = { type: "code_chunk", content: "const x = 1;" };
    expect(sseCodeChunkEventSchema.parse(valid)).toBeTruthy();
  });

  it("sseCompleteEventSchema validates", () => {
    const valid = { type: "complete", summary: "Done" };
    expect(sseCompleteEventSchema.parse(valid)).toBeTruthy();
  });

  it("sseErrorEventSchema validates", () => {
    const valid = { type: "error", message: "Something broke" };
    expect(sseErrorEventSchema.parse(valid)).toBeTruthy();
  });
});

describe("llmProviderConfigSchema", () => {
  it("validates correct config", () => {
    const valid = {
      id: "1", name: "Local LM Studio", type: "lm-studio",
      endpoint: "http://localhost:1234",
    };
    expect(llmProviderConfigSchema.parse(valid)).toBeTruthy();
  });

  it("rejects invalid endpoint", () => {
    expect(() => llmProviderConfigSchema.parse({
      id: "1", name: "Bad", type: "ollama", endpoint: "not-a-url",
    })).toThrow();
  });
});

describe("queueTelemetrySchema", () => {
  it("validates correct data", () => {
    const valid = {
      pending: 5, active: 2, maxQueueSize: 100,
      utilizationPercent: 7, isOverloaded: false,
    };
    expect(queueTelemetrySchema.parse(valid)).toEqual(valid);
  });
});

describe("estimateTokens", () => {
  it("returns ceil of length / 4", () => {
    expect(estimateTokens("abcd")).toBe(1);
    expect(estimateTokens("abcde")).toBe(2);
    expect(estimateTokens("")).toBe(0);
  });
});

describe("CONTEXT_LIMITS", () => {
  it("has expected keys", () => {
    expect(CONTEXT_LIMITS.small).toBe(8192);
    expect(CONTEXT_LIMITS.medium).toBe(32768);
    expect(CONTEXT_LIMITS.large).toBe(65536);
    expect(CONTEXT_LIMITS.xlarge).toBe(131072);
  });
});

describe("CONTEXT_ALLOCATION", () => {
  it("allocations sum to 1.0", () => {
    const sum = Object.values(CONTEXT_ALLOCATION).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1.0);
  });
});

describe("MODEL_PRESETS", () => {
  it("has at least one preset", () => {
    expect(MODEL_PRESETS.length).toBeGreaterThan(0);
  });

  it("each preset has required fields", () => {
    for (const preset of MODEL_PRESETS) {
      expect(preset.id).toBeDefined();
      expect(preset.name).toBeDefined();
      expect(["reasoning", "coding", "hybrid"]).toContain(preset.role);
    }
  });
});

describe("getModelPreset", () => {
  it("finds existing preset", () => {
    const preset = getModelPreset("ministral-3-14b-reasoning");
    expect(preset).toBeDefined();
    expect(preset!.role).toBe("reasoning");
  });

  it("returns undefined for unknown preset", () => {
    expect(getModelPreset("nonexistent")).toBeUndefined();
  });
});

describe("detectModelRole", () => {
  it("detects reasoning models", () => {
    expect(detectModelRole("ministral-3")).toBe("reasoning");
    expect(detectModelRole("deepseek-r1")).toBe("reasoning");
  });

  it("detects coding models", () => {
    expect(detectModelRole("qwen3-coder-30b")).toBe("coding");
    expect(detectModelRole("starcoder2")).toBe("coding");
  });

  it("defaults to hybrid", () => {
    expect(detectModelRole("some-random-model")).toBe("hybrid");
  });
});

describe("getOptimalTemperature", () => {
  it("returns lower temperature for reasoning planners", () => {
    expect(getOptimalTemperature("ministral-3", "planner")).toBe(0.2);
  });

  it("returns standard temperature for coding builders", () => {
    expect(getOptimalTemperature("qwen3-coder", "builder")).toBe(0.25);
  });
});

describe("RECOMMENDED_PAIRINGS", () => {
  it("has quality, balanced, and longContext pairings", () => {
    expect(RECOMMENDED_PAIRINGS.quality).toBeDefined();
    expect(RECOMMENDED_PAIRINGS.balanced).toBeDefined();
    expect(RECOMMENDED_PAIRINGS.longContext).toBeDefined();
  });
});

describe("database tables are exported", () => {
  it("projects table exists", () => {
    expect(projects).toBeDefined();
  });

  it("analyticsEvents table exists", () => {
    expect(analyticsEvents).toBeDefined();
  });

  it("feedbacks table exists", () => {
    expect(feedbacks).toBeDefined();
  });

  it("insights table exists", () => {
    expect(insights).toBeDefined();
  });

  it("projectVersions table exists", () => {
    expect(projectVersions).toBeDefined();
  });

  it("dreamTeamMembers table exists", () => {
    expect(dreamTeamMembers).toBeDefined();
  });

  it("activityLogs table exists", () => {
    expect(activityLogs).toBeDefined();
  });

  it("projectFiles table exists", () => {
    expect(projectFiles).toBeDefined();
  });
});

describe("analytics schemas", () => {
  it("analyticsEventSchema validates correct data", () => {
    const valid = { id: "1", type: "generation_started", data: {}, timestamp: 123 };
    expect(analyticsEventSchema.parse(valid)).toBeTruthy();
  });

  it("analyticsEventSchema rejects invalid type", () => {
    expect(() => analyticsEventSchema.parse({
      id: "1", type: "invalid", data: {}, timestamp: 123,
    })).toThrow();
  });

  it("feedbackSchema validates correct data", () => {
    const valid = {
      id: "1", projectId: "p1", rating: "positive",
      prompt: "test", timestamp: 123,
    };
    expect(feedbackSchema.parse(valid)).toBeTruthy();
  });

  it("insightSchema validates correct data", () => {
    const valid = {
      id: "1", type: "pattern", title: "Test", description: "desc",
      actionable: true, priority: "high", generatedAt: 123,
    };
    expect(insightSchema.parse(valid)).toBeTruthy();
  });
});

describe("agent schemas", () => {
  it("dreamTeamPersonaSchema validates", () => {
    const valid = {
      id: "1", name: "Test", title: "Dev", inspiration: "test",
      color: "blue", focus: ["code"], personality: "friendly",
    };
    expect(dreamTeamPersonaSchema.parse(valid)).toBeTruthy();
  });

  it("dreamTeamSettingsSchema has defaults", () => {
    const result = dreamTeamSettingsSchema.parse({ personas: [] });
    expect(result.enabled).toBe(true);
    expect(result.discussionDepth).toBe("balanced");
  });

  it("defaultDreamTeamPersonas is non-empty", () => {
    expect(defaultDreamTeamPersonas.length).toBeGreaterThan(0);
  });

  it("CORE_DREAM_TEAM is non-empty", () => {
    expect(CORE_DREAM_TEAM.length).toBeGreaterThan(0);
  });

  it("teamMemberRoleSchema validates roles", () => {
    expect(teamMemberRoleSchema.parse("architect")).toBe("architect");
    expect(() => teamMemberRoleSchema.parse("invalid")).toThrow();
  });
});

describe("generation schemas", () => {
  it("projectFilesSchema validates", () => {
    const valid = {
      id: "1", projectId: "p1", path: "src/index.ts",
      content: "code", size: 100, lineCount: 10, hash: "abc",
      createdAt: 1, updatedAt: 2,
    };
    expect(projectFilesSchema.parse(valid)).toBeTruthy();
  });

  it("budgetStatusSchema validates", () => {
    const valid = {
      withinBudget: true, tokensUsed: 100, tokenLimit: 1000,
      costUsed: 0.5, costLimit: 10, tokenPercent: 10,
      costPercent: 5, warningLevel: "none",
    };
    expect(budgetStatusSchema.parse(valid)).toBeTruthy();
  });

  it("budgetStatusSchema rejects invalid warningLevel", () => {
    expect(() => budgetStatusSchema.parse({
      withinBudget: true, tokensUsed: 0, tokenLimit: null,
      costUsed: 0, costLimit: null, tokenPercent: 0,
      costPercent: 0, warningLevel: "invalid",
    })).toThrow();
  });
});

describe("insert schemas", () => {
  it("insertProjectDbSchema omits id, createdAt, updatedAt", () => {
    const result = insertProjectDbSchema.parse({
      name: "Test Project",
      messages: [],
    });
    expect(result.name).toBe("Test Project");
  });
});
