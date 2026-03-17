import { Router } from "express";
import { asyncHandler } from "../lib/async-handler";
import { z } from "zod";
import { storage } from "../storage";
import { taskPlannerService } from "../services/task-planner.service";
import { createSSEConnection } from "../lib/sse";
import logger from "../lib/logger";
import { randomUUID } from "crypto";

const router = Router();

router.get("/:projectId/tasks", asyncHandler(async (req, res) => {
  const tasks = await storage.getProjectTasks(req.params.projectId);
  res.json(tasks);
}));

router.get("/:projectId/tasks/:taskId", asyncHandler(async (req, res) => {
  const task = await storage.getProjectTask(req.params.taskId);
  if (!task || task.projectId !== req.params.projectId) {
    return res.status(404).json({ error: "Task not found" });
  }
  res.json(task);
}));

const createTaskSchema = z.object({
  title: z.string().min(1).max(500),
  description: z.string().max(5000).optional(),
  status: z.enum(["draft", "planning", "planned", "building", "done", "failed"]).optional(),
});

router.post("/:projectId/tasks", asyncHandler(async (req, res) => {
  const parsed = createTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
  }

  const project = await storage.getProject(req.params.projectId);
  if (!project) {
    return res.status(404).json({ error: "Project not found" });
  }

  const existingTasks = await storage.getProjectTasks(req.params.projectId);
  const maxPosition = existingTasks.reduce((max, t) => Math.max(max, t.position), 0);

  const task = await storage.createProjectTask({
    projectId: req.params.projectId,
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    status: parsed.data.status ?? "draft",
    position: maxPosition + 1,
  });

  logger.info("Project task created", { taskId: task.id, projectId: req.params.projectId });
  res.status(201).json(task);

  if (task.status === "draft" && req.query.autoplan !== "false") {
    taskPlannerService.requestPlanning(req.params.projectId, task.id);
  }
}));

const updateTaskSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  description: z.string().max(5000).optional(),
  status: z.enum(["draft", "planning", "planned", "building", "done", "failed"]).optional(),
  position: z.number().optional(),
  aiInstructions: z.any().optional(),
});

router.patch("/:projectId/tasks/:taskId", asyncHandler(async (req, res) => {
  const parsed = updateTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
  }

  const existing = await storage.getProjectTask(req.params.taskId);
  if (!existing || existing.projectId !== req.params.projectId) {
    return res.status(404).json({ error: "Task not found" });
  }

  const updated = await storage.updateProjectTask(req.params.taskId, parsed.data);
  res.json(updated);
}));

router.delete("/:projectId/tasks/:taskId", asyncHandler(async (req, res) => {
  const existing = await storage.getProjectTask(req.params.taskId);
  if (!existing || existing.projectId !== req.params.projectId) {
    return res.status(404).json({ error: "Task not found" });
  }

  const success = await storage.deleteProjectTask(req.params.taskId);
  if (!success) return res.status(500).json({ error: "Failed to delete task" });
  res.json({ success: true });
}));

router.post("/:projectId/tasks/:taskId/plan", asyncHandler(async (req, res) => {
  const existing = await storage.getProjectTask(req.params.taskId);
  if (!existing || existing.projectId !== req.params.projectId) {
    return res.status(404).json({ error: "Task not found" });
  }

  taskPlannerService.planTask(req.params.projectId, req.params.taskId).catch(err => {
    logger.error("Background planning failed", { taskId: req.params.taskId, error: String(err) });
  });

  res.json({ status: "planning", taskId: req.params.taskId });
}));

router.post("/:projectId/tasks/:taskId/start-build", asyncHandler(async (req, res) => {
  const existing = await storage.getProjectTask(req.params.taskId);
  if (!existing || existing.projectId !== req.params.projectId) {
    return res.status(404).json({ error: "Task not found" });
  }

  if (existing.status !== "planned") {
    return res.status(400).json({ error: "Task must be in 'planned' status to start building" });
  }

  const allTasks = await storage.getProjectTasks(req.params.projectId);
  const alreadyBuilding = allTasks.find(t => t.status === "building" && t.id !== req.params.taskId);
  if (alreadyBuilding) {
    return res.status(409).json({ error: "Another task is already being built", activeTaskId: alreadyBuilding.id });
  }

  const updated = await storage.updateProjectTask(req.params.taskId, { status: "building" });
  logger.info("Task build started", { taskId: req.params.taskId, projectId: req.params.projectId });
  res.json(updated);
}));

router.post("/:projectId/tasks/:taskId/cancel-plan", asyncHandler(async (req, res) => {
  const cancelled = taskPlannerService.cancelPlanning(req.params.taskId);
  res.json({ success: cancelled });
}));

router.get("/:projectId/tasks/planning/status", asyncHandler(async (req, res) => {
  const jobs = taskPlannerService.getActiveJobs().filter(j => j.projectId === req.params.projectId);
  res.json({ jobs });
}));

router.get("/:projectId/tasks/stream", asyncHandler(async (req, res) => {
  const sse = createSSEConnection(req, res, "task-planner-stream");
  taskPlannerService.addSSEConnection(req.params.projectId, sse);

  const tasks = await storage.getProjectTasks(req.params.projectId);
  const jobs = taskPlannerService.getActiveJobs().filter(j => j.projectId === req.params.projectId);
  sse.sendData({ type: "initial_state", tasks, planningJobs: jobs });
}));

router.post("/:projectId/tasks/plan-all", asyncHandler(async (req, res) => {
  taskPlannerService.planUnplannedTasks(req.params.projectId);
  res.json({ status: "triggered" });
}));

router.post("/:projectId/tasks/reorder", asyncHandler(async (req, res) => {
  const schema = z.object({
    taskIds: z.array(z.string()).min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
  }

  for (let i = 0; i < parsed.data.taskIds.length; i++) {
    await storage.updateProjectTask(parsed.data.taskIds[i], { position: i });
  }

  const tasks = await storage.getProjectTasks(req.params.projectId);
  res.json(tasks);
}));

export default router;
