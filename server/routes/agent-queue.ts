import { Router } from "express";
import { asyncHandler } from "../lib/async-handler";
import { parallelAgentQueue } from "../services/parallel-agent-queue.service";
import { z } from "zod";

const router = Router();

router.get("/jobs", asyncHandler(async (_req, res) => {
  const limit = parseInt(String(_req.query.limit) || "30", 10);
  res.json(parallelAgentQueue.getRecentJobs(limit));
}));

router.get("/jobs/running", asyncHandler(async (_req, res) => {
  res.json(parallelAgentQueue.getRunningJobs());
}));

router.get("/jobs/queued", asyncHandler(async (_req, res) => {
  res.json(parallelAgentQueue.getQueuedJobs());
}));

router.get("/jobs/:id", asyncHandler(async (req, res) => {
  const job = parallelAgentQueue.getJob(String(req.params.id));
  if (!job) return res.status(404).json({ error: "Job not found" });
  res.json(job);
}));

const enqueueSchema = z.object({
  projectId: z.string().min(1),
  projectName: z.string().min(1),
  prompt: z.string().min(1),
  priority: z.number().min(1).max(10).optional(),
});

router.post("/enqueue", asyncHandler(async (req, res) => {
  const parsed = enqueueSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
  }
  try {
    const job = parallelAgentQueue.enqueue(
      parsed.data.projectId,
      parsed.data.projectName,
      parsed.data.prompt,
      parsed.data.priority
    );
    res.json(job);
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : "Enqueue failed" });
  }
}));

const batchEnqueueSchema = z.object({
  items: z.array(z.object({
    projectId: z.string().min(1),
    projectName: z.string().min(1),
    prompt: z.string().min(1),
  })).min(1).max(10),
});

router.post("/enqueue/batch", asyncHandler(async (req, res) => {
  const parsed = batchEnqueueSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
  }
  const result = parallelAgentQueue.enqueueBatch(parsed.data.items);
  res.json({
    enqueued: result.jobs.length,
    skipped: result.skipped.length,
    jobs: result.jobs,
    skippedDetails: result.skipped,
  });
}));

router.post("/jobs/:id/cancel", asyncHandler(async (req, res) => {
  const success = parallelAgentQueue.cancel(String(req.params.id));
  if (!success) return res.status(404).json({ error: "Job not found or already completed" });
  res.json({ success: true });
}));

router.post("/projects/:projectId/cancel", asyncHandler(async (req, res) => {
  const success = parallelAgentQueue.cancelByProject(String(req.params.projectId));
  if (!success) return res.status(404).json({ error: "No active job for this project" });
  res.json({ success: true });
}));

router.get("/resources", asyncHandler(async (_req, res) => {
  res.json(parallelAgentQueue.getResourceInfo());
}));

router.get("/stats", asyncHandler(async (_req, res) => {
  res.json(parallelAgentQueue.getQueueStats());
}));

router.get("/events", asyncHandler(async (req, res) => {
  const since = req.query.since ? parseInt(String(req.query.since), 10) : undefined;
  const projectId = req.query.projectId ? String(req.query.projectId) : undefined;
  const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 100;
  res.json(parallelAgentQueue.getEvents(since, projectId, limit));
}));

const configSchema = z.object({
  maxConcurrent: z.number().min(1).max(10),
});

router.post("/config", asyncHandler(async (req, res) => {
  const parsed = configSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid config", details: parsed.error.errors });
  }
  parallelAgentQueue.setMaxConcurrent(parsed.data.maxConcurrent);
  res.json({ success: true, maxConcurrent: parsed.data.maxConcurrent });
}));

router.post("/clear-completed", asyncHandler(async (_req, res) => {
  const count = parallelAgentQueue.clearCompleted();
  res.json({ cleared: count });
}));

export default router;
