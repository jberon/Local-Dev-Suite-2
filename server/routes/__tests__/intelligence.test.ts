import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../lib/async-handler", () => ({ asyncHandler: (fn: any) => fn }));
vi.mock("../../lib/logger", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock("../../lib/errors", () => ({
  getErrorMessage: (e: any) => e?.message || String(e),
}));
vi.mock("../../services/enhanced-analysis.service", () => ({
  enhancedAnalysisService: {
    analyzeCode: vi.fn(() => ({ issues: [], score: 100 })),
  },
}));
vi.mock("../../services/feedback-learning.service", () => ({
  feedbackLearningService: {
    getStats: vi.fn(() => ({ learnedPatterns: 5 })),
    getAllPatterns: vi.fn(() => []),
    getProjectPatterns: vi.fn(() => []),
    removePattern: vi.fn(),
    addPattern: vi.fn(),
  },
}));
vi.mock("../../services/extended-thinking.service", () => ({
  extendedThinkingService: {
    getMode: vi.fn(() => "standard"),
    setMode: vi.fn(),
    setProjectMode: vi.fn(),
    getSessions: vi.fn(() => []),
  },
}));
vi.mock("../../services/context-manager.service", () => ({
  smartContextService: {
    getProjectMemory: vi.fn(),
  },
  contextBudgetService: {
    getModelContextLimit: vi.fn(() => 8192),
    selectRelevantFiles: vi.fn(() => []),
  },
  semanticContextService: {
    indexProject: vi.fn(),
    retrieve: vi.fn(() => []),
    getIndexStats: vi.fn(),
    invalidateProject: vi.fn(),
  },
}));
vi.mock("@shared/schema", () => ({
  CONTEXT_LIMITS: {},
  CONTEXT_ALLOCATION: {
    systemPrompt: 0.1,
    userMessage: 0.2,
    codeContext: 0.4,
    chatHistory: 0.2,
    outputBuffer: 0.1,
  },
}));
vi.mock("../../services/outcome-learning.service", () => ({
  outcomeLearningService: {
    getInsights: vi.fn(() => ({ topPerformers: [], weakSpots: [] })),
    getLeaderboard: vi.fn(() => []),
    recordOutcome: vi.fn(),
    getBestModel: vi.fn(),
  },
}));
vi.mock("../../services/predictive-error-prevention.service", () => ({
  predictiveErrorPreventionService: {
    getStats: vi.fn(() => ({ totalPatterns: 0, totalAssessments: 0, preventionRate: 0 })),
    assessRisk: vi.fn(() => ({ risk: "low" })),
    recordOutcome: vi.fn(),
    learnNewPattern: vi.fn(() => "pattern-1"),
    getPreventivePrompt: vi.fn(() => "preventive prompt"),
  },
}));
vi.mock("../../services/adaptive-decomposition.service", () => ({
  adaptiveDecompositionService: {
    getAllProfiles: vi.fn(() => []),
    getOptimalStrategy: vi.fn(() => ({ strategy: "basic" })),
    recordOutcome: vi.fn(),
    getRecommendation: vi.fn(() => ({ recommendation: "use basic" })),
    getDecompositionThresholds: vi.fn(() => ({ low: 3, high: 10 })),
  },
}));
vi.mock("../../services/cross-project-knowledge.service", () => ({
  crossProjectKnowledgeService: {
    getLibraryStats: vi.fn(() => ({ totalPatterns: 0, avgQualityScore: 0, categories: [] })),
    extractPatterns: vi.fn(() => []),
    searchPatterns: vi.fn(() => []),
    getPatternContext: vi.fn(() => "context"),
    recordPatternOutcome: vi.fn(),
    removePattern: vi.fn(),
  },
}));
vi.mock("../../services/speculative-generation.service", () => ({
  speculativeGenerationService: {
    getStats: vi.fn(() => ({ totalSessions: 0, avgQualityImprovement: 0 })),
    getConfig: vi.fn(() => ({ enabled: true })),
    configure: vi.fn(),
    generate: vi.fn(() => ({ sessionId: "s1", candidates: [] })),
    selectCandidate: vi.fn(),
    getSession: vi.fn(),
    getRecentSessions: vi.fn(() => []),
  },
}));

import { enhancedAnalysisService } from "../../services/enhanced-analysis.service";
import { feedbackLearningService } from "../../services/feedback-learning.service";
import { extendedThinkingService } from "../../services/extended-thinking.service";
import { smartContextService, semanticContextService } from "../../services/context-manager.service";
import { outcomeLearningService } from "../../services/outcome-learning.service";
import { predictiveErrorPreventionService } from "../../services/predictive-error-prevention.service";
import { adaptiveDecompositionService } from "../../services/adaptive-decomposition.service";
import { crossProjectKnowledgeService } from "../../services/cross-project-knowledge.service";
import { speculativeGenerationService } from "../../services/speculative-generation.service";

function createMockReq(overrides: any = {}): any {
  return { query: {}, params: {}, body: {}, ...overrides };
}

function createMockRes(): any {
  const res: any = { statusCode: 200, _json: null };
  res.status = vi.fn((code: number) => { res.statusCode = code; return res; });
  res.json = vi.fn((data: any) => { res._json = data; return res; });
  return res;
}

let router: any;

beforeEach(async () => {
  vi.clearAllMocks();
  const mod = await import("../intelligence");
  router = mod.default;
});

function getHandler(method: string, path: string) {
  const layer = router.stack.find(
    (l: any) => l.route?.path === path && l.route?.methods[method]
  );
  if (!layer) throw new Error(`No route found: ${method} ${path}`);
  const handlers = layer.route.stack.map((s: any) => s.handle);
  return handlers[handlers.length - 1];
}

describe("GET /status", () => {
  it("returns intelligence status", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/status")(req, res);
    expect(res.json).toHaveBeenCalled();
    expect(res._json.data).toBeDefined();
    expect(res._json.data.version).toBe("2.0.0");
  });

  it("returns 500 on error", async () => {
    (extendedThinkingService.getMode as any).mockImplementation(() => { throw new Error("fail"); });
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/status")(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    (extendedThinkingService.getMode as any).mockReturnValue("standard");
  });
});

describe("POST /analyze", () => {
  it("analyzes code", async () => {
    const req = createMockReq({ body: { code: "const x = 1;", filePath: "test.ts" } });
    const res = createMockRes();
    await getHandler("post", "/analyze")(req, res);
    expect(enhancedAnalysisService.analyzeCode).toHaveBeenCalledWith("const x = 1;", "test.ts");
  });

  it("returns 400 for invalid body", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/analyze")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("GET /patterns", () => {
  it("returns all patterns", async () => {
    const req = createMockReq({ query: {} });
    const res = createMockRes();
    await getHandler("get", "/patterns")(req, res);
    expect(feedbackLearningService.getAllPatterns).toHaveBeenCalled();
  });

  it("returns patterns for specific project", async () => {
    const req = createMockReq({ query: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("get", "/patterns")(req, res);
    expect(feedbackLearningService.getProjectPatterns).toHaveBeenCalledWith("p1");
  });
});

describe("GET /patterns/stats", () => {
  it("returns pattern stats", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/patterns/stats")(req, res);
    expect(feedbackLearningService.getStats).toHaveBeenCalled();
  });
});

describe("DELETE /patterns/:patternId", () => {
  it("removes a pattern", async () => {
    (feedbackLearningService.removePattern as any).mockReturnValue(true);
    const req = createMockReq({ params: { patternId: "pat-1" } });
    const res = createMockRes();
    await getHandler("delete", "/patterns/:patternId")(req, res);
    expect(res._json.success).toBe(true);
  });

  it("returns 404 for missing pattern", async () => {
    (feedbackLearningService.removePattern as any).mockReturnValue(false);
    const req = createMockReq({ params: { patternId: "missing" } });
    const res = createMockRes();
    await getHandler("delete", "/patterns/:patternId")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});

describe("POST /patterns/export", () => {
  it("exports all patterns", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/patterns/export")(req, res);
    expect(res._json.patterns).toBeDefined();
    expect(res._json.version).toBe("2.0.0");
  });
});

describe("POST /patterns/import", () => {
  it("imports patterns", async () => {
    const req = createMockReq({
      body: { patterns: [{ pattern: "test", category: "code" }] },
    });
    const res = createMockRes();
    await getHandler("post", "/patterns/import")(req, res);
    expect(res._json.imported).toBe(1);
  });

  it("returns 400 for invalid body", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/patterns/import")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("GET /thinking/mode", () => {
  it("returns current thinking mode", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/thinking/mode")(req, res);
    expect(res._json.currentMode).toBe("standard");
  });
});

describe("POST /thinking/mode", () => {
  it("sets thinking mode", async () => {
    const req = createMockReq({ body: { mode: "extended" } });
    const res = createMockRes();
    await getHandler("post", "/thinking/mode")(req, res);
    expect(extendedThinkingService.setMode).toHaveBeenCalledWith("extended");
    expect(res._json.success).toBe(true);
  });

  it("sets project-specific mode", async () => {
    const req = createMockReq({ body: { mode: "deep", projectId: "p1" } });
    const res = createMockRes();
    await getHandler("post", "/thinking/mode")(req, res);
    expect(extendedThinkingService.setProjectMode).toHaveBeenCalledWith("p1", "deep");
  });

  it("returns 400 for invalid mode", async () => {
    const req = createMockReq({ body: { mode: "invalid" } });
    const res = createMockRes();
    await getHandler("post", "/thinking/mode")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("GET /context/:projectId", () => {
  it("returns context when available", async () => {
    (smartContextService.getProjectMemory as any).mockReturnValue({
      keyDecisions: ["d1"],
      userPreferences: {},
      filesMentioned: [],
      errorsEncountered: [],
      successfulPatterns: [],
      lastUpdated: Date.now(),
    });
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("get", "/context/:projectId")(req, res);
    expect(res._json.hasContext).toBe(true);
  });

  it("returns empty context when not found", async () => {
    (smartContextService.getProjectMemory as any).mockReturnValue(null);
    const req = createMockReq({ params: { projectId: "p1" } });
    const res = createMockRes();
    await getHandler("get", "/context/:projectId")(req, res);
    expect(res._json.hasContext).toBe(false);
  });
});

describe("GET /context-budget", () => {
  it("returns context budget", async () => {
    const req = createMockReq({ query: { modelName: "gpt-4" } });
    const res = createMockRes();
    await getHandler("get", "/context-budget")(req, res);
    expect(res._json.maxTokens).toBeDefined();
    expect(res._json.breakdown).toBeDefined();
  });
});

describe("POST /outcome-learning/record", () => {
  it("records an outcome", async () => {
    const req = createMockReq({
      body: { model: "m1", taskType: "code", tier: "fast", qualityScore: 0.9 },
    });
    const res = createMockRes();
    await getHandler("post", "/outcome-learning/record")(req, res);
    expect(outcomeLearningService.recordOutcome).toHaveBeenCalled();
    expect(res._json.data.success).toBe(true);
  });

  it("returns 400 when fields missing", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/outcome-learning/record")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("GET /outcome-learning/leaderboard", () => {
  it("returns leaderboard", async () => {
    const req = createMockReq();
    const res = createMockRes();
    await getHandler("get", "/outcome-learning/leaderboard")(req, res);
    expect(res._json.data).toBeDefined();
  });
});

describe("GET /outcome-learning/best-model", () => {
  it("returns best model", async () => {
    (outcomeLearningService.getBestModel as any).mockReturnValue({ model: "m1" });
    const req = createMockReq({ query: { taskType: "code", candidates: "m1,m2" } });
    const res = createMockRes();
    await getHandler("get", "/outcome-learning/best-model")(req, res);
    expect(res._json.data.model).toBe("m1");
  });

  it("returns 400 when params missing", async () => {
    const req = createMockReq({ query: {} });
    const res = createMockRes();
    await getHandler("get", "/outcome-learning/best-model")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 when no model found", async () => {
    (outcomeLearningService.getBestModel as any).mockReturnValue(null);
    const req = createMockReq({ query: { taskType: "code", candidates: "m1" } });
    const res = createMockRes();
    await getHandler("get", "/outcome-learning/best-model")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});

describe("POST /semantic-context/index", () => {
  it("indexes project", async () => {
    const req = createMockReq({
      body: { projectId: "p1", files: [{ path: "a.ts", content: "code" }] },
    });
    const res = createMockRes();
    await getHandler("post", "/semantic-context/index")(req, res);
    expect(semanticContextService.indexProject).toHaveBeenCalled();
    expect(res._json.data.success).toBe(true);
  });

  it("returns 400 when fields missing", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/semantic-context/index")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /error-prevention/assess", () => {
  it("assesses risk", async () => {
    const req = createMockReq({ body: { prompt: "build something" } });
    const res = createMockRes();
    await getHandler("post", "/error-prevention/assess")(req, res);
    expect(res._json.data.risk).toBe("low");
  });

  it("returns 400 when prompt missing", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/error-prevention/assess")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /error-prevention/learn", () => {
  it("learns a pattern", async () => {
    const req = createMockReq({
      body: { name: "p1", promptExample: "test", errorCategory: "syntax", scaffolding: "fix" },
    });
    const res = createMockRes();
    await getHandler("post", "/error-prevention/learn")(req, res);
    expect(res._json.data.patternId).toBe("pattern-1");
  });
});

describe("GET /error-prevention/preventive-prompt", () => {
  it("returns preventive prompt", async () => {
    const req = createMockReq({ query: { prompt: "test" } });
    const res = createMockRes();
    await getHandler("get", "/error-prevention/preventive-prompt")(req, res);
    expect(res._json.data.preventivePrompt).toBe("preventive prompt");
  });

  it("returns 400 when prompt missing", async () => {
    const req = createMockReq({ query: {} });
    const res = createMockRes();
    await getHandler("get", "/error-prevention/preventive-prompt")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /adaptive-decomposition/strategy", () => {
  it("returns optimal strategy", async () => {
    const req = createMockReq({
      body: { model: "m1", taskType: "code", promptComplexity: 5 },
    });
    const res = createMockRes();
    await getHandler("post", "/adaptive-decomposition/strategy")(req, res);
    expect(res._json.data.strategy).toBe("basic");
  });

  it("returns 400 when fields missing", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/adaptive-decomposition/strategy")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /knowledge/extract", () => {
  it("extracts patterns", async () => {
    const req = createMockReq({
      body: { projectId: "p1", files: [{ path: "a.ts" }], qualityScore: 0.9 },
    });
    const res = createMockRes();
    await getHandler("post", "/knowledge/extract")(req, res);
    expect(crossProjectKnowledgeService.extractPatterns).toHaveBeenCalled();
  });

  it("returns 400 when fields missing", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/knowledge/extract")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /knowledge/search", () => {
  it("searches patterns", async () => {
    const req = createMockReq({ body: { query: "react" } });
    const res = createMockRes();
    await getHandler("post", "/knowledge/search")(req, res);
    expect(crossProjectKnowledgeService.searchPatterns).toHaveBeenCalled();
  });

  it("returns 400 when query missing", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/knowledge/search")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("DELETE /knowledge/:patternId", () => {
  it("removes a pattern", async () => {
    (crossProjectKnowledgeService.removePattern as any).mockReturnValue(true);
    const req = createMockReq({ params: { patternId: "pat-1" } });
    const res = createMockRes();
    await getHandler("delete", "/knowledge/:patternId")(req, res);
    expect(res._json.data.success).toBe(true);
  });

  it("returns 404 for missing pattern", async () => {
    (crossProjectKnowledgeService.removePattern as any).mockReturnValue(false);
    const req = createMockReq({ params: { patternId: "missing" } });
    const res = createMockRes();
    await getHandler("delete", "/knowledge/:patternId")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});

describe("POST /speculative/configure", () => {
  it("configures speculative generation", async () => {
    const req = createMockReq({ body: { enabled: false } });
    const res = createMockRes();
    await getHandler("post", "/speculative/configure")(req, res);
    expect(speculativeGenerationService.configure).toHaveBeenCalled();
  });
});

describe("POST /speculative/generate", () => {
  it("generates candidates", async () => {
    const req = createMockReq({ body: { prompt: "test" } });
    const res = createMockRes();
    await getHandler("post", "/speculative/generate")(req, res);
    expect(res._json.data.sessionId).toBe("s1");
  });

  it("returns 400 when prompt missing", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/speculative/generate")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("POST /speculative/select", () => {
  it("selects a candidate", async () => {
    (speculativeGenerationService.selectCandidate as any).mockReturnValue({ id: "c1" });
    const req = createMockReq({ body: { sessionId: "s1", candidateId: "c1" } });
    const res = createMockRes();
    await getHandler("post", "/speculative/select")(req, res);
    expect(res._json.data.id).toBe("c1");
  });

  it("returns 404 when not found", async () => {
    (speculativeGenerationService.selectCandidate as any).mockReturnValue(null);
    const req = createMockReq({ body: { sessionId: "s1", candidateId: "c1" } });
    const res = createMockRes();
    await getHandler("post", "/speculative/select")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("returns 400 when fields missing", async () => {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    await getHandler("post", "/speculative/select")(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("GET /speculative/session/:sessionId", () => {
  it("returns session", async () => {
    (speculativeGenerationService.getSession as any).mockReturnValue({ id: "s1" });
    const req = createMockReq({ params: { sessionId: "s1" } });
    const res = createMockRes();
    await getHandler("get", "/speculative/session/:sessionId")(req, res);
    expect(res._json.data.id).toBe("s1");
  });

  it("returns 404 when not found", async () => {
    (speculativeGenerationService.getSession as any).mockReturnValue(null);
    const req = createMockReq({ params: { sessionId: "missing" } });
    const res = createMockRes();
    await getHandler("get", "/speculative/session/:sessionId")(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
