import { Router } from "express";
import { asyncHandler } from "../lib/async-handler";
import { parallelAgentQueue, circuitBreaker, calculateComplexityScore } from "../services/parallel-agent-queue.service";
import { knowledgeSharing } from "../services/knowledge-sharing.service";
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

  let lastResourceData: any = null;
  let lastResourceBroadcast = 0;
  const resourceChanged = (newData: any) => {
    if (!lastResourceData) return true;
    const memDelta = Math.abs(newData.freeMemoryGB - lastResourceData.freeMemoryGB);
    const cpuDelta = Math.abs(newData.cpuUsagePercent - lastResourceData.cpuUsagePercent);
    return memDelta > 0.5 || cpuDelta > 5;
  };

  const jobUpdateTimestamps = new Map<string, number[]>();
  const shouldSendJobUpdate = (jobId: string): boolean => {
    const now = Date.now();
    const timestamps = jobUpdateTimestamps.get(jobId) || [];
    const recentUpdates = timestamps.filter(t => now - t < 1000);
    recentUpdates.push(now);
    jobUpdateTimestamps.set(jobId, recentUpdates);
    return recentUpdates.length <= 10;
  };

  try {
    const jobs = parallelAgentQueue.getAllJobs();
    const stats = parallelAgentQueue.getQueueStats();
    const resources = parallelAgentQueue.getResourceInfo();
    const events = parallelAgentQueue.getEvents(undefined, undefined, 50);
    safeSend(`data: ${JSON.stringify({ type: "initial:state", data: { jobs, stats, resources, events } })}\n\n`);
  } catch {}

  const onJobUpdate = (job: any) => {
    if (shouldSendJobUpdate(job.id)) {
      safeSend(`data: ${JSON.stringify({ type: "job:update", data: job })}\n\n`);
    }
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
      const now = Date.now();
      const resources = parallelAgentQueue.getResourceInfo();
      const elapsed = now - lastResourceBroadcast;
      if (elapsed >= 3000 || resourceChanged(resources)) {
        safeSend(`data: ${JSON.stringify({ type: "resource:update", data: resources })}\n\n`);
        lastResourceData = resources;
        lastResourceBroadcast = now;
      }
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

router.get("/models", asyncHandler(async (_req, res) => {
  const resources = parallelAgentQueue.getResourceInfo();
  const models = [
    { id: "auto", name: "Auto-select (Recommended)", description: "Let the system choose the best model based on performance history" },
    { id: "planner", name: "Planner Model", description: "Best for planning and architecture tasks" },
    { id: "builder", name: "Builder Model", description: "Best for code generation tasks" },
    { id: "reviewer", name: "Reviewer Model", description: "Best for code review and testing tasks" },
  ];
  res.json({ models, resources });
}));

router.get("/knowledge/:projectId", asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  try {
    if (knowledgeSharing) {
      const knowledge = knowledgeSharing.findRelevant(projectId);
      res.json({ insights: knowledge || [] });
    } else {
      res.json({ insights: [] });
    }
  } catch {
    res.json({ insights: [] });
  }
}));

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
  preferredModel: z.string().optional(),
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

router.get("/history/:projectId", asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const allJobs = parallelAgentQueue.getAllJobs();
  const projectJobs = allJobs
    .filter(j => j.projectId === projectId && (j.status === "completed" || j.status === "failed" || j.status === "cancelled"))
    .sort((a, b) => (b.completedAt || b.queuedAt) - (a.completedAt || a.queuedAt));
  res.json(projectJobs);
}));

router.post("/rerun/:jobId", asyncHandler(async (req, res) => {
  const { jobId } = req.params;
  const { promptOverride } = req.body || {};
  const originalJob = parallelAgentQueue.getAllJobs().find(j => j.id === jobId);
  if (!originalJob) {
    return res.status(404).json({ error: "Job not found" });
  }
  const result = parallelAgentQueue.enqueue(
    originalJob.projectId,
    originalJob.projectName,
    promptOverride || originalJob.prompt,
  );
  res.json(result);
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

router.post("/estimate", asyncHandler(async (req, res) => {
  const { prompts, projectCount } = req.body;

  const complexityScores = (prompts || []).map((p: string) => calculateComplexityScore(p));
  const avgComplexity = complexityScores.length > 0
    ? complexityScores.reduce((a: number, b: number) => a + b, 0) / complexityScores.length
    : 5;

  const resources = parallelAgentQueue.getResourceInfo();
  const stats = parallelAgentQueue.getQueueStats();

  const maxConcurrent = resources.maxConcurrentAgents;
  const batches = Math.ceil((projectCount || 1) / Math.max(1, maxConcurrent));
  const baseTimePerJobMs = avgComplexity * 30000;
  const estimatedTotalTimeMs = batches * baseTimePerJobMs;

  const memoryPerAgentGB = 2;
  const estimatedMemoryGB = Math.min(projectCount || 1, maxConcurrent) * memoryPerAgentGB;

  res.json({
    complexity: {
      average: Math.round(avgComplexity * 10) / 10,
      scores: complexityScores,
      level: avgComplexity <= 3 ? "Low" : avgComplexity <= 6 ? "Medium" : "High",
    },
    time: {
      estimatedMs: estimatedTotalTimeMs,
      estimatedMinutes: Math.round(estimatedTotalTimeMs / 60000),
      batches,
      maxConcurrent,
    },
    resources: {
      estimatedMemoryGB: Math.round(estimatedMemoryGB * 10) / 10,
      availableMemoryGB: Math.round(resources.freeMemoryGB * 10) / 10,
      modelSlotsNeeded: Math.min(projectCount || 1, maxConcurrent),
      modelSlotsAvailable: resources.modelSlots.available,
      willQueue: (projectCount || 1) > maxConcurrent,
    },
    queue: {
      currentlyQueued: stats.queuedJobs,
      currentlyRunning: stats.runningJobs,
      estimatedWaitMs: stats.queuedJobs * baseTimePerJobMs,
    },
  });
}));

router.get("/metrics", asyncHandler(async (_req, res) => {
  const allJobs = parallelAgentQueue.getAllJobs();
  const completedJobs = allJobs.filter(j => j.status === "completed");
  const failedJobs = allJobs.filter(j => j.status === "failed");

  const totalJobs = allJobs.length;
  const totalCompleted = completedJobs.length;
  const totalFailed = failedJobs.length;
  const successRate = totalJobs > 0 ? Math.round((totalCompleted / totalJobs) * 100) : 0;

  const completionTimes = completedJobs
    .filter(j => j.startedAt && j.completedAt)
    .map(j => (j.completedAt! - j.startedAt!));
  const avgCompletionTimeMs = completionTimes.length > 0
    ? completionTimes.reduce((a, b) => a + b, 0) / completionTimes.length
    : 0;

  const totalTokens = allJobs.reduce((sum, j) => sum + (j.tokensUsed || 0), 0);

  const totalFiles = completedJobs.reduce((sum, j) => sum + (j.generatedFiles?.length || 0), 0);

  const modelUsage: Record<string, { total: number; completed: number; failed: number; avgTimeMs: number }> = {};
  allJobs.forEach(j => {
    const model = j.model || "unknown";
    if (!modelUsage[model]) modelUsage[model] = { total: 0, completed: 0, failed: 0, avgTimeMs: 0 };
    modelUsage[model].total++;
    if (j.status === "completed") modelUsage[model].completed++;
    if (j.status === "failed") modelUsage[model].failed++;
  });
  Object.keys(modelUsage).forEach(model => {
    const modelJobs = completedJobs.filter(j => (j.model || "unknown") === model && j.startedAt && j.completedAt);
    modelUsage[model].avgTimeMs = modelJobs.length > 0
      ? modelJobs.reduce((sum, j) => sum + (j.completedAt! - j.startedAt!), 0) / modelJobs.length
      : 0;
  });

  const complexityBuckets = { low: 0, medium: 0, high: 0 };
  allJobs.forEach(j => {
    if (j.complexityScore <= 3) complexityBuckets.low++;
    else if (j.complexityScore <= 6) complexityBuckets.medium++;
    else complexityBuckets.high++;
  });

  const dayAgo = Date.now() - 86400000;
  const recentJobs = allJobs.filter(j => j.queuedAt > dayAgo);

  const hourlyThroughput: Array<{ hour: number; count: number }> = [];
  for (let i = 23; i >= 0; i--) {
    const hourStart = Date.now() - (i + 1) * 3600000;
    const hourEnd = Date.now() - i * 3600000;
    const count = completedJobs.filter(j => j.completedAt && j.completedAt >= hourStart && j.completedAt < hourEnd).length;
    hourlyThroughput.push({ hour: 23 - i, count });
  }

  res.json({
    summary: {
      totalJobs,
      totalCompleted,
      totalFailed,
      successRate,
      avgCompletionTimeMs: Math.round(avgCompletionTimeMs),
      totalTokens,
      totalFiles,
    },
    modelUsage,
    complexityDistribution: complexityBuckets,
    recent: {
      last24h: recentJobs.length,
      hourlyThroughput,
    },
  });
}));

router.post("/refactor", asyncHandler(async (req, res) => {
  const { projectIds, prompt, label } = req.body;

  if (!projectIds || !Array.isArray(projectIds) || projectIds.length === 0) {
    return res.status(400).json({ error: "At least one project ID required" });
  }
  if (!prompt || typeof prompt !== "string") {
    return res.status(400).json({ error: "Prompt is required" });
  }

  const { storage } = await import("../storage");
  const results: Array<{ projectId: string; jobId: string; status: string }> = [];
  const errors: Array<{ projectId: string; error: string }> = [];

  for (const projectId of projectIds) {
    try {
      let projectName = projectId;
      try {
        const project = await storage.getProject(projectId);
        if (project) projectName = project.name;
      } catch {}

      const job = parallelAgentQueue.enqueue(
        projectId,
        projectName,
        `[Cross-Project Refactoring${label ? `: ${label}` : ""}]\n\n${prompt}`,
      );
      results.push({ projectId, jobId: job.id, status: "queued" });
    } catch (err: any) {
      errors.push({ projectId, error: err.message || String(err) });
    }
  }

  res.json({
    total: projectIds.length,
    queued: results.length,
    failed: errors.length,
    results,
    errors,
  });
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
