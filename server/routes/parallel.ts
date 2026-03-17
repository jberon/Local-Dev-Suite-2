import { Router, Request, Response } from "express";
import { modelPoolManager } from "../services/model-pool-manager.service";
import { parallelPipelineService } from "../services/parallel-pipeline.service";
import logger from "../lib/logger";
import { getErrorMessage } from "../lib/errors";
import { asyncHandler } from "../lib/async-handler";

const router = Router();

router.get("/pool/discover", asyncHandler(async (_req: Request, res: Response) => {
  try {
    const models = await modelPoolManager.discoverModels();
    const result: Record<string, unknown[]> = {};
    for (const [endpoint, modelList] of Array.from(models.entries())) {
      result[endpoint] = modelList;
    }
    res.json({ success: true, models: result });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: getErrorMessage(error),
    });
  }
}));

router.get("/pool/stats", asyncHandler(async (_req: Request, res: Response) => {
  res.json(modelPoolManager.getStats());
}));

router.get("/pool/slots", asyncHandler(async (_req: Request, res: Response) => {
  res.json(modelPoolManager.getSlots());
}));

router.post("/pool/configure", asyncHandler(async (req: Request, res: Response) => {
  const { endpoints, maxSlotsPerModel, roleAssignments } = req.body;

  if (endpoints && Array.isArray(endpoints)) {
    modelPoolManager.configure({ endpoints });
  }
  if (typeof maxSlotsPerModel === "number") {
    modelPoolManager.setMaxSlotsPerModel(maxSlotsPerModel);
  }
  if (roleAssignments && typeof roleAssignments === "object") {
    for (const [model, role] of Object.entries(roleAssignments)) {
      if (["planner", "builder", "reviewer", "any"].includes(role as string)) {
        modelPoolManager.setRoleAssignment(model, role as "planner" | "builder" | "reviewer" | "any");
      }
    }
  }

  res.json({ success: true, stats: modelPoolManager.getStats() });
}));

router.post("/pool/start-discovery", asyncHandler(async (req: Request, res: Response) => {
  const { intervalMs } = req.body;
  modelPoolManager.startDiscovery(intervalMs);
  res.json({ success: true, message: "Discovery started" });
}));

router.post("/pool/stop-discovery", asyncHandler(async (_req: Request, res: Response) => {
  modelPoolManager.stopDiscovery();
  res.json({ success: true, message: "Discovery stopped" });
}));

router.post("/pool/role", asyncHandler(async (req: Request, res: Response) => {
  const { model, role } = req.body;
  if (!model || !role) {
    return res.status(400).json({ error: "model and role are required" });
  }
  if (!["planner", "builder", "reviewer", "any"].includes(role)) {
    return res.status(400).json({ error: "role must be planner, builder, reviewer, or any" });
  }
  modelPoolManager.setRoleAssignment(model, role);
  res.json({ success: true });
}));

router.get("/pipeline/config", asyncHandler(async (_req: Request, res: Response) => {
  res.json(parallelPipelineService.getConfig());
}));

router.post("/pipeline/configure", asyncHandler(async (req: Request, res: Response) => {
  const config = req.body;
  parallelPipelineService.configure(config);
  res.json({ success: true, config: parallelPipelineService.getConfig() });
}));

router.get("/pipeline/state", asyncHandler(async (_req: Request, res: Response) => {
  res.json(parallelPipelineService.getExecutionState());
}));

router.get("/orchestrator/status", asyncHandler(async (_req: Request, res: Response) => {
  try {
    const { parallelPipelineOrchestrator } = await import("../services/parallel-pipeline-orchestrator.service");
    const activePipelines = parallelPipelineOrchestrator.getActivePipelines();
    res.json({ active: activePipelines.length, pipelines: activePipelines });
  } catch (e: unknown) {
    logger.debug("Failed to fetch orchestrator status", { error: getErrorMessage(e) });
    res.json({ active: 0, pipelines: [] });
  }
}));

router.post("/orchestrator/cancel/:pipelineId", asyncHandler(async (req: Request, res: Response) => {
  try {
    const { parallelPipelineOrchestrator } = await import("../services/parallel-pipeline-orchestrator.service");
    parallelPipelineOrchestrator.cancelPipeline(String(req.params.pipelineId));
    res.json({ success: true });
  } catch (e: unknown) {
    logger.warn("Failed to cancel pipeline", { pipelineId: req.params.pipelineId, error: getErrorMessage(e) });
    res.status(500).json({ error: "Failed to cancel pipeline" });
  }
}));

router.get("/scheduler/config", asyncHandler(async (_req: Request, res: Response) => {
  try {
    const { parallelSchedulerService } = await import("../services/parallel-scheduler.service");
    res.json(parallelSchedulerService.getConfig());
  } catch (e: unknown) {
    logger.debug("Failed to fetch scheduler config", { error: getErrorMessage(e) });
    res.json({});
  }
}));

router.post("/scheduler/configure", asyncHandler(async (req: Request, res: Response) => {
  try {
    const { parallelSchedulerService } = await import("../services/parallel-scheduler.service");
    parallelSchedulerService.configure(req.body);
    res.json({ success: true, config: parallelSchedulerService.getConfig() });
  } catch (e: unknown) {
    res.status(500).json({ error: getErrorMessage(e) });
  }
}));

router.get("/scheduler/execution/:taskId", asyncHandler(async (req: Request, res: Response) => {
  try {
    const { parallelSchedulerService } = await import("../services/parallel-scheduler.service");
    const state = parallelSchedulerService.getExecutionState(String(req.params.taskId));
    res.json(state || { active: false });
  } catch (e: unknown) {
    res.json({ active: false });
  }
}));

router.post("/scheduler/cancel/:taskId", asyncHandler(async (req: Request, res: Response) => {
  try {
    const { parallelSchedulerService } = await import("../services/parallel-scheduler.service");
    const cancelled = parallelSchedulerService.cancelExecution(String(req.params.taskId));
    res.json({ success: cancelled });
  } catch (e: unknown) {
    res.status(500).json({ error: getErrorMessage(e) });
  }
}));

router.get("/dag/:taskId", asyncHandler(async (req: Request, res: Response) => {
  try {
    const { taskDecompositionService } = await import("../services/task-decomposition.service");
    const viz = taskDecompositionService.getDAGVisualization(String(req.params.taskId));
    if (!viz) {
      return res.status(404).json({ error: "Task not found" });
    }
    res.json(viz);
  } catch (e: unknown) {
    res.status(500).json({ error: getErrorMessage(e) });
  }
}));

router.get("/dag/:taskId/ready", asyncHandler(async (req: Request, res: Response) => {
  try {
    const { taskDecompositionService } = await import("../services/task-decomposition.service");
    const ready = taskDecompositionService.findAllExecutableSubtasks(String(req.params.taskId));
    res.json({ ready: ready.map(s => ({ id: s.id, title: s.title, type: s.type })) });
  } catch (e: unknown) {
    res.json({ ready: [] });
  }
}));

router.get("/performance/stats", asyncHandler(async (_req: Request, res: Response) => {
  try {
    const { performanceModelRouting } = await import("../services/performance-model-routing.service");
    res.json(performanceModelRouting.getAllStats());
  } catch (e: unknown) {
    logger.debug("Failed to fetch performance stats", { error: getErrorMessage(e) });
    res.json({ models: [] });
  }
}));

router.get("/performance/best-model", asyncHandler(async (req: Request, res: Response) => {
  try {
    const { performanceModelRouting } = await import("../services/performance-model-routing.service");
    const role = (req.query.role as string) || "any";
    const prompt = (req.query.prompt as string) || "";
    const candidates = req.query.candidates
      ? String(req.query.candidates).split(",")
      : [];
    const best = performanceModelRouting.getBestModel(
      role as "planner" | "builder" | "reviewer" | "any",
      prompt
    );
    res.json({ model: best });
  } catch (e: unknown) {
    logger.debug("Failed to find best model", { error: getErrorMessage(e) });
    res.json({ model: null });
  }
}));

export default router;
