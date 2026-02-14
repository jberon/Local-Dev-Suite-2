import { Router } from "express";
import { asyncHandler } from "../lib/async-handler";
import { bestOfNGenerationService } from "../services/best-of-n-generation.service";
import { smartModelRoutingService } from "../services/smart-model-routing.service";
import { executionValidationService } from "../services/execution-validation.service";
import { progressiveAppTypesService } from "../services/progressive-app-types.service";
import { modelBenchmarkService } from "../services/model-benchmark.service";
import { guidedGenerationService } from "../services/guided-generation.service";
import { exportPipelineService } from "../services/export-pipeline.service";
import { documentationRAGService } from "../services/documentation-rag.service";
import { webContainerSandboxService } from "../services/webcontainer-sandbox.service";
import { communityTemplatesService } from "../services/community-templates.service";
import { projectContextPanelService } from "../services/project-context-panel.service";
import { storage } from "../storage";

const router = Router();

router.get("/smart-routing/analyze", asyncHandler(async (req, res) => {
  const prompt = (req.query.prompt as string) || "";
  const model = req.query.model as string | undefined;
  if (!prompt) {
    return res.status(400).json({ error: "prompt query parameter is required" });
  }
  const decision = smartModelRoutingService.routeTask(prompt, undefined, model);
  res.json(decision);
}));

router.post("/smart-routing/analyze", asyncHandler(async (req, res) => {
  const { prompt, existingCode, model } = req.body;
  if (!prompt) {
    return res.status(400).json({ error: "prompt is required" });
  }
  const decision = smartModelRoutingService.routeTask(prompt, existingCode, model);
  res.json(decision);
}));

router.get("/smart-routing/stats", asyncHandler(async (_req, res) => {
  res.json(smartModelRoutingService.getRoutingStats());
}));

router.post("/execution-validation/validate", asyncHandler(async (req, res) => {
  const { code, projectName } = req.body;
  if (!code) {
    return res.status(400).json({ error: "code is required" });
  }
  const issues = executionValidationService.analyzeCodeForPotentialIssues(code);
  const bundle = executionValidationService.generateValidationBundle(code, projectName);
  res.json({ issues, bundle: { checkScript: bundle.checkScript, timeout: bundle.timeout } });
}));

router.get("/execution-validation/stats", asyncHandler(async (_req, res) => {
  res.json(executionValidationService.getStats());
}));

router.get("/best-of-n/config", asyncHandler(async (_req, res) => {
  res.json(bestOfNGenerationService.getConfig());
}));

router.put("/best-of-n/config", asyncHandler(async (req, res) => {
  bestOfNGenerationService.updateConfig(req.body);
  res.json(bestOfNGenerationService.getConfig());
}));

router.get("/best-of-n/metrics", asyncHandler(async (_req, res) => {
  res.json(bestOfNGenerationService.getMetrics());
}));

router.post("/best-of-n/should-use", asyncHandler(async (req, res) => {
  const { promptComplexity, modelCapability } = req.body;
  const result = bestOfNGenerationService.shouldUseBestOfN(promptComplexity || 5, modelCapability || "medium");
  res.json(result);
}));

router.get("/app-types", asyncHandler(async (_req, res) => {
  res.json(progressiveAppTypesService.getAllTypes());
}));

router.post("/app-types/detect", asyncHandler(async (req, res) => {
  const { prompt, existingCode } = req.body;
  if (!prompt) {
    return res.status(400).json({ error: "prompt is required" });
  }
  const decision = progressiveAppTypesService.detectAppType(prompt, existingCode);
  res.json(decision);
}));

router.post("/app-types/scaffold", asyncHandler(async (req, res) => {
  const { type, appName, features } = req.body;
  if (!type || !appName) {
    return res.status(400).json({ error: "type and appName are required" });
  }
  const scaffold = progressiveAppTypesService.generateAppScaffold(type, appName, features || []);
  const systemPrompt = progressiveAppTypesService.getSystemPromptForType(type);
  res.json({ scaffold, systemPrompt });
}));

router.get("/benchmark/tasks", asyncHandler(async (_req, res) => {
  res.json(modelBenchmarkService.getTasks());
}));

router.post("/benchmark/score", asyncHandler(async (req, res) => {
  const { taskId, generatedCode, generationTimeMs } = req.body;
  if (!taskId || !generatedCode) {
    return res.status(400).json({ error: "taskId and generatedCode are required" });
  }
  const result = modelBenchmarkService.scoreTaskResult(taskId, generatedCode, generationTimeMs || 0);
  res.json(result);
}));

router.post("/benchmark/report", asyncHandler(async (req, res) => {
  const { modelName, taskResults } = req.body;
  if (!modelName || !taskResults) {
    return res.status(400).json({ error: "modelName and taskResults are required" });
  }
  const report = modelBenchmarkService.generateReport(modelName, taskResults);
  res.json(report);
}));

router.get("/benchmark/reports", asyncHandler(async (_req, res) => {
  res.json(modelBenchmarkService.getAllReports());
}));

router.get("/benchmark/reports/:model", asyncHandler(async (req, res) => {
  const report = modelBenchmarkService.getReport(req.params.model);
  if (!report) {
    return res.status(404).json({ error: "No report found for this model" });
  }
  res.json(report);
}));

router.post("/guided/analyze", asyncHandler(async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) {
    return res.status(400).json({ error: "prompt is required" });
  }
  const analysis = guidedGenerationService.analyzeAmbiguity(prompt);
  res.json(analysis);
}));

router.post("/guided/session", asyncHandler(async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) {
    return res.status(400).json({ error: "prompt is required" });
  }
  const session = guidedGenerationService.createSession(prompt);
  res.json(session);
}));

router.post("/guided/session/:id/answers", asyncHandler(async (req, res) => {
  const { answers } = req.body;
  if (!answers) {
    return res.status(400).json({ error: "answers are required" });
  }
  const refined = guidedGenerationService.submitAnswers(req.params.id, answers);
  if (!refined) {
    return res.status(404).json({ error: "Session not found" });
  }
  res.json({ refinedPrompt: refined });
}));

router.get("/guided/session/:id", asyncHandler(async (req, res) => {
  const session = guidedGenerationService.getSession(req.params.id);
  if (!session) {
    return res.status(404).json({ error: "Session not found" });
  }
  res.json(session);
}));

router.post("/export", asyncHandler(async (req, res) => {
  const { code, format, projectName, includeDockerfile, includeReadme, includeTailwind, includeTypeScript } = req.body;
  if (!code || !projectName) {
    return res.status(400).json({ error: "code and projectName are required" });
  }
  const result = exportPipelineService.exportProject(code, {
    format: format || "vite",
    projectName,
    includeDockerfile: includeDockerfile !== false,
    includeReadme: includeReadme !== false,
    includeTailwind: includeTailwind !== false,
    includeTypeScript: includeTypeScript || false,
  });
  res.json(result);
}));

router.get("/docs/search", asyncHandler(async (req, res) => {
  const query = (req.query.q as string) || "";
  const limit = parseInt(req.query.limit as string) || 5;
  if (!query) {
    return res.status(400).json({ error: "q query parameter is required" });
  }
  const result = documentationRAGService.retrieve(query, limit);
  res.json({
    entries: result.entries.map(e => ({ id: e.id, library: e.library, topic: e.topic, category: e.category })),
    promptAddition: result.promptAddition,
    tokensEstimate: result.tokensEstimate,
  });
}));

router.get("/docs/all", asyncHandler(async (_req, res) => {
  const entries = documentationRAGService.getAll();
  res.json(entries.map(e => ({ id: e.id, library: e.library, topic: e.topic, category: e.category, keywords: e.keywords })));
}));

router.get("/docs/stats", asyncHandler(async (_req, res) => {
  res.json(documentationRAGService.getStats());
}));

router.get("/sandbox/status", asyncHandler(async (_req, res) => {
  res.json(webContainerSandboxService.checkStatus());
}));

router.post("/sandbox/boot-payload", asyncHandler(async (req, res) => {
  const { code, projectName, includeTailwind, includeRouter, includeIcons, customDependencies } = req.body;
  if (!code || !projectName) {
    return res.status(400).json({ error: "code and projectName are required" });
  }
  const payload = webContainerSandboxService.generateBootPayload(code, {
    projectName,
    includeTailwind: includeTailwind !== false,
    includeRouter: includeRouter || false,
    includeIcons: includeIcons || false,
    customDependencies: customDependencies || {},
  });
  res.json(payload);
}));

router.get("/sandbox/bootstrap-script", asyncHandler(async (_req, res) => {
  res.setHeader("Content-Type", "application/javascript");
  res.send(webContainerSandboxService.getClientBootstrapScript());
}));

router.get("/community-templates", asyncHandler(async (req, res) => {
  const query = {
    query: req.query.q as string | undefined,
    category: req.query.category as string | undefined,
    tags: req.query.tags ? (req.query.tags as string).split(",") : undefined,
    sortBy: req.query.sortBy as "rating" | "downloads" | "newest" | "quality" | undefined,
    limit: parseInt(req.query.limit as string) || 20,
    offset: parseInt(req.query.offset as string) || 0,
    visibility: "public" as const,
  };
  const result = communityTemplatesService.search(query);
  res.json(result);
}));

router.post("/community-templates", asyncHandler(async (req, res) => {
  const { name, description, category, tags, prompt, code, authorId, authorName, visibility, qualityScore } = req.body;
  if (!name || !code || !authorId) {
    return res.status(400).json({ error: "name, code, and authorId are required" });
  }
  const template = communityTemplatesService.saveTemplate({
    name,
    description: description || "",
    category: category || "general",
    tags: tags || [],
    prompt: prompt || "",
    code,
    authorId,
    authorName: authorName || "Anonymous",
    visibility: visibility || "public",
    qualityScore,
  });
  res.json(template);
}));

router.get("/community-templates/categories", asyncHandler(async (_req, res) => {
  res.json(communityTemplatesService.getCategories());
}));

router.get("/community-templates/tags", asyncHandler(async (req, res) => {
  const limit = parseInt(req.query.limit as string) || 20;
  res.json(communityTemplatesService.getPopularTags(limit));
}));

router.get("/community-templates/stats", asyncHandler(async (_req, res) => {
  res.json(communityTemplatesService.getStats());
}));

router.get("/community-templates/:id", asyncHandler(async (req, res) => {
  const template = communityTemplatesService.getTemplate(req.params.id);
  if (!template) {
    return res.status(404).json({ error: "Template not found" });
  }
  res.json(template);
}));

router.post("/community-templates/:id/rate", asyncHandler(async (req, res) => {
  const { userId, rating, review } = req.body;
  if (!userId || !rating) {
    return res.status(400).json({ error: "userId and rating are required" });
  }
  const success = communityTemplatesService.rateTemplate(req.params.id, userId, rating, review || "");
  if (!success) {
    return res.status(404).json({ error: "Template not found" });
  }
  res.json({ success: true });
}));

router.post("/community-templates/:id/download", asyncHandler(async (req, res) => {
  communityTemplatesService.recordDownload(req.params.id);
  const template = communityTemplatesService.getTemplate(req.params.id);
  if (!template) {
    return res.status(404).json({ error: "Template not found" });
  }
  res.json({ code: template.code, prompt: template.prompt });
}));

router.delete("/community-templates/:id", asyncHandler(async (req, res) => {
  const success = communityTemplatesService.deleteTemplate(req.params.id);
  if (!success) {
    return res.status(404).json({ error: "Template not found" });
  }
  res.json({ success: true });
}));

router.post("/context/analyze", asyncHandler(async (req, res) => {
  const { projectId, code, messages, maxTokens } = req.body;
  if (!projectId) {
    return res.status(400).json({ error: "projectId is required" });
  }

  let projectCode = code;
  let projectMessages = messages;

  if (!projectCode) {
    const project = await storage.getProject(projectId);
    if (project) {
      projectCode = project.generatedCode || "";
      projectMessages = (project.messages || []).map((m: any) => ({ role: m.role, content: m.content }));
    }
  }

  const understanding = projectContextPanelService.analyzeProject(
    projectId,
    projectCode || "",
    projectMessages || [],
    maxTokens
  );
  res.json(understanding);
}));

router.get("/context/:projectId", asyncHandler(async (req, res) => {
  const ctx = projectContextPanelService.getContext(req.params.projectId);
  if (!ctx) {
    return res.status(404).json({ error: "No context found for this project" });
  }
  res.json(ctx);
}));

router.get("/context/:projectId/summary", asyncHandler(async (req, res) => {
  const summary = projectContextPanelService.generateContextSummary(req.params.projectId);
  res.json({ summary });
}));

router.post("/context/budget", asyncHandler(async (req, res) => {
  const { systemPrompt, conversationHistory, ragContext, codeContext, maxTokens } = req.body;
  const budget = projectContextPanelService.calculateContextBudget(
    systemPrompt || "",
    conversationHistory || "",
    ragContext || "",
    codeContext || "",
    maxTokens
  );
  res.json(budget);
}));

export default router;
