import { Router } from "express";
import { asyncHandler } from "../lib/async-handler";
import { parallelAgentQueue, circuitBreaker } from "../services/parallel-agent-queue.service";
import { z } from "zod";

const router = Router();

router.get("/stream", (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.write("data: {\"type\":\"connected\"}\n\n");

  const safeSend = (data: string) => {
    if (!res.destroyed) {
      try {
        res.write(data);
      } catch (err) {
        // Client disconnected
      }
    }
  };

  try {
    const jobs = parallelAgentQueue.getAllJobs();
    const stats = parallelAgentQueue.getQueueStats();
    const resources = parallelAgentQueue.getResourceInfo();
    const events = parallelAgentQueue.getEvents(undefined, undefined, 50);
    safeSend(`data: ${JSON.stringify({ type: "initial:state", data: { jobs, stats, resources, events } })}\n\n`);
  } catch {}

  const onJobUpdate = (job: any) => {
    safeSend(`data: ${JSON.stringify({ type: "job:update", data: job })}\n\n`);
  };
  const onResourceUpdate = (resources: any) => {
    safeSend(`data: ${JSON.stringify({ type: "resource:update", data: resources })}\n\n`);
  };
  const onNewEvent = (event: any) => {
    safeSend(`data: ${JSON.stringify({ type: "event:new", data: event })}\n\n`);
  };
  const onStatsUpdate = (stats: any) => {
    safeSend(`data: ${JSON.stringify({ type: "stats:update", data: stats })}\n\n`);
  };

  parallelAgentQueue.on("job:update", onJobUpdate);
  parallelAgentQueue.on("resource:update", onResourceUpdate);
  parallelAgentQueue.on("event:new", onNewEvent);
  parallelAgentQueue.on("stats:update", onStatsUpdate);

  const heartbeat = setInterval(() => {
    safeSend(": heartbeat\n\n");
  }, 15000);

  const resourceInterval = setInterval(() => {
    try {
      const resources = parallelAgentQueue.getResourceInfo();
      safeSend(`data: ${JSON.stringify({ type: "resource:update", data: resources })}\n\n`);
    } catch {}
  }, 5000);

  req.on("close", () => {
    parallelAgentQueue.off("job:update", onJobUpdate);
    parallelAgentQueue.off("resource:update", onResourceUpdate);
    parallelAgentQueue.off("event:new", onNewEvent);
    parallelAgentQueue.off("stats:update", onStatsUpdate);
    clearInterval(heartbeat);
    clearInterval(resourceInterval);
  });
});

router.get("/jobs", asyncHandler(async (_req, res) => {
  const limitStr = _req.query.limit ? String(_req.query.limit) : "30";
  const limit = parseInt(limitStr, 10) || 30;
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

router.post("/jobs/:id/pause", asyncHandler(async (req, res) => {
  const success = parallelAgentQueue.pauseJob(String(req.params.id));
  if (!success) return res.status(404).json({ error: "Job not found or not running" });
  res.json({ success: true });
}));

router.post("/jobs/:id/resume", asyncHandler(async (req, res) => {
  const success = parallelAgentQueue.resumeJob(String(req.params.id));
  if (!success) return res.status(404).json({ error: "Job not found or not paused" });
  res.json({ success: true });
}));

router.post("/jobs/:id/retry", asyncHandler(async (req, res) => {
  const success = parallelAgentQueue.retryJob(String(req.params.id));
  if (!success) return res.status(404).json({ error: "Job not found, not failed, or max retries reached" });
  res.json({ success: true });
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

router.get("/circuit-breaker", asyncHandler(async (_req, res) => {
  res.json({ breakers: circuitBreaker.getStatus() });
}));

router.post("/circuit-breaker/:modelId/reset", asyncHandler(async (req, res) => {
  circuitBreaker.reset(String(req.params.modelId));
  res.json({ success: true });
}));

router.post("/restore", asyncHandler(async (_req, res) => {
  const restored = await parallelAgentQueue.restoreJobsFromDb();
  res.json({ restored });
}));

router.post("/save", asyncHandler(async (_req, res) => {
  const saved = await parallelAgentQueue.saveAllJobsToDb();
  res.json({ saved });
}));

const reorderSchema = z.object({
  newPriority: z.number().min(1).max(10),
});

router.post("/jobs/:id/reorder", asyncHandler(async (req, res) => {
  const parsed = reorderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
  }
  const job = parallelAgentQueue.getJob(String(req.params.id));
  if (!job) return res.status(404).json({ error: "Job not found" });
  if (job.status !== "queued") return res.status(400).json({ error: "Only queued jobs can be reordered" });
  parallelAgentQueue.updatePriority(String(req.params.id), parsed.data.newPriority);
  res.json({ success: true, newPriority: parsed.data.newPriority });
}));

router.get("/performance", asyncHandler(async (_req, res) => {
  try {
    const { performanceModelRouting } = await import("../services/performance-model-routing.service");
    const stats = performanceModelRouting.getAllStats();
    res.json(stats);
  } catch (err) {
    res.json({ models: [], message: "Performance tracking not available" });
  }
}));

router.get("/health", asyncHandler(async (_req, res) => {
  const stats = parallelAgentQueue.getQueueStats();
  const resources = parallelAgentQueue.getResourceInfo();
  res.json({
    status: "healthy",
    uptime: process.uptime(),
    timestamp: Date.now(),
    queue: {
      running: stats.runningJobs,
      queued: stats.queuedJobs,
      total: stats.totalJobs,
    },
    resources: {
      memoryUsedGB: +(resources.totalMemoryGB - resources.freeMemoryGB).toFixed(1),
      memoryTotalGB: resources.totalMemoryGB,
      cpuUsagePercent: resources.cpuUsagePercent,
      modelSlotsAvailable: resources.modelSlots.available,
    },
  });
}));

export default router;
