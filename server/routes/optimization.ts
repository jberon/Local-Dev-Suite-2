import { Router } from "express";
import { modelProviderService } from "../services/model-provider.service";
import { resilienceService } from "../services/resilience.service";
import { smartRetryService } from "../services/smart-retry.service";
import { generationCheckpointService } from "../services/generation-checkpoint.service";
import { smartTemplatesService } from "../services/smart-templates.service";
import { asyncHandler } from "../lib/async-handler";
import { getErrorMessage } from "../lib/errors";
import { registerAlertsRoutes } from "./optimization/alerts.routes";
import { registerAutonomyRoutes } from "./optimization/autonomy.routes";
import { registerBuildModeRoutes } from "./optimization/build-mode.routes";
import { registerDesignModeRoutes } from "./optimization/design-mode.routes";
import { registerDeploymentRoutes } from "./optimization/deployment.routes";
import { registerPerformanceRoutes } from "./optimization/performance.routes";
import { registerReasoningRoutes } from "./optimization/reasoning.routes";
import { registerContextRoutes } from "./optimization/context.routes";
import { registerDocumentationRoutes } from "./optimization/documentation.routes";
import { registerAnalysisRoutes } from "./optimization/analysis.routes";
import { registerSecurityRoutes } from "./optimization/security.routes";
import { registerValidationRoutes } from "./optimization/validation.routes";
import { registerIntelligenceRoutes } from "./optimization/intelligence.routes";

const router = Router();

router.get("/m4-pro-recommendations", asyncHandler((_req, res) => {
  try {
    const recommendations = modelProviderService.getM4ProRecommendations();
    res.json(recommendations);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/resource-status", asyncHandler((_req, res) => {
  try {
    const status = modelProviderService.getResourceStatus();
    res.json(status);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/models", asyncHandler((_req, res) => {
  try {
    const plannerModels = modelProviderService.getModelsForRole("planner");
    const builderModels = modelProviderService.getModelsForRole("builder");
    const generalModels = modelProviderService.getModelsForRole("general");

    res.json({
      planner: plannerModels,
      builder: builderModels,
      general: generalModels,
    });
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/resilience-stats", asyncHandler((_req, res) => {
  try {
    const stats = resilienceService.getStats();
    res.json(stats);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/cache-stats", asyncHandler((_req, res) => {
  try {
    const stats = modelProviderService.getCacheStats();
    res.json(stats);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.post("/reset-circuit/:key", asyncHandler((req, res) => {
  try {
    const key = req.params.key as string;
    resilienceService.resetCircuit(key);
    res.json({ success: true, message: `Circuit breaker '${key}' reset` });
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/health", asyncHandler((_req, res) => {
  try {
    const resourceStatus = modelProviderService.getResourceStatus();
    const resilienceStats = resilienceService.getStats();
    const cacheStats = modelProviderService.getCacheStats();

    const openCircuits = Object.values(resilienceStats.circuitBreakers)
      .filter(cb => cb.state === "open").length;

    const status = {
      status: openCircuits === 0 ? "healthy" : "degraded",
      timestamp: new Date().toISOString(),
      resources: {
        activeRequests: resourceStatus.activeRequests,
        queuedRequests: resourceStatus.queuedRequests,
        estimatedWaitMs: resourceStatus.estimatedWaitMs,
        gpuMemoryUsedMB: resourceStatus.gpuMemoryUsedMB,
      },
      resilience: {
        openCircuits,
        totalCircuits: Object.keys(resilienceStats.circuitBreakers).length,
      },
      cache: {
        hitRate: cacheStats.hits / Math.max(1, cacheStats.hits + cacheStats.misses),
        totalHits: cacheStats.hits,
        totalMisses: cacheStats.misses,
        deduplicated: cacheStats.deduplicated,
      },
    };

    res.json(status);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/hot-swap", asyncHandler((_req, res) => {
  try {
    res.json({
      enabled: modelProviderService.isHotSwapEnabled(),
      threshold: modelProviderService.getHotSwapThreshold(),
      memoryPressure: modelProviderService.getMemoryPressure(),
      history: modelProviderService.getHotSwapHistory(),
    });
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.post("/hot-swap/configure", asyncHandler((req, res) => {
  try {
    const { enabled, threshold } = req.body;

    if (typeof enabled === "boolean") {
      modelProviderService.setHotSwapEnabled(enabled);
    }
    if (typeof threshold === "number") {
      modelProviderService.setHotSwapThreshold(threshold);
    }

    res.json({
      enabled: modelProviderService.isHotSwapEnabled(),
      threshold: modelProviderService.getHotSwapThreshold(),
    });
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/retry-strategies", asyncHandler((_req, res) => {
  try {
    const stats = smartRetryService.getStats();
    res.json(stats.strategyEffectiveness);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/checkpoints/:projectId/stats", asyncHandler((req, res) => {
  try {
    const projectId = req.params.projectId as string;
    const stats = generationCheckpointService.getCheckpointStats(projectId);
    res.json(stats);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/checkpoints/:projectId", asyncHandler((req, res) => {
  try {
    const projectId = req.params.projectId as string;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
    const includeAutoSaves = req.query.includeAutoSaves !== "false";

    const checkpoints = generationCheckpointService.getCheckpoints(projectId, { 
      limit, 
      includeAutoSaves 
    });
    res.json(checkpoints);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.delete("/checkpoints/:projectId/auto-saves", asyncHandler((req, res) => {
  try {
    const projectId = req.params.projectId as string;
    const deletedCount = generationCheckpointService.clearAutoSaves(projectId);
    res.json({ success: true, deletedCount });
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.post("/templates", asyncHandler((req, res) => {
  try {
    const template = smartTemplatesService.addTemplate(req.body);
    res.status(201).json(template);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/templates/search", asyncHandler((req, res) => {
  try {
    const query = req.query.q as string;
    const category = req.query.category as string | undefined;
    const templates = smartTemplatesService.findTemplates(query, category as Parameters<typeof smartTemplatesService.findTemplates>[1]);
    res.json(templates);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/templates/category/:category", asyncHandler((req, res) => {
  try {
    const templates = smartTemplatesService.getByCategory(req.params.category as Parameters<typeof smartTemplatesService.getByCategory>[0]);
    res.json(templates);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/templates/popular", asyncHandler((req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const templates = smartTemplatesService.getPopularTemplates(limit);
    res.json(templates);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.post("/templates/:templateId/generate", asyncHandler((req, res) => {
  try {
    const { variables, projectId } = req.body;
    const result = smartTemplatesService.generateFromTemplate(
      req.params.templateId as string,
      variables,
      projectId
    );
    res.json(result);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.post("/templates/analyze-project", asyncHandler((req, res) => {
  try {
    const { projectId, files } = req.body;
    const analysis = smartTemplatesService.analyzeProject(projectId, files);
    res.json(analysis);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

registerAlertsRoutes(router);
registerAutonomyRoutes(router);
registerBuildModeRoutes(router);
registerDesignModeRoutes(router);
registerDeploymentRoutes(router);
registerPerformanceRoutes(router);
registerReasoningRoutes(router);
registerContextRoutes(router);
registerDocumentationRoutes(router);
registerAnalysisRoutes(router);
registerSecurityRoutes(router);
registerValidationRoutes(router);
registerIntelligenceRoutes(router);

import subRoutes from "./optimization/index";
router.use("/", subRoutes);

export default router;
