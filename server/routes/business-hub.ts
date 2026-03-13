import { Router } from "express";
import { storage } from "../storage";
import { z } from "zod";
import { asyncHandler } from "../lib/async-handler";
import { businessHubService, getAllExecutives } from "../services/business-hub";
import { createSSEConnection } from "../lib/sse";
import { logger } from "../lib/logger";

const router = Router();

router.get("/:id/business-hub", asyncHandler(async (req, res) => {
  const projectId = req.params.id;
  const project = await storage.getProject(projectId);
  if (!project) {
    return res.status(404).json({ error: "Project not found" });
  }

  let hub = await storage.getBusinessHub(projectId);
  const session = businessHubService.getSession(projectId);
  const executives = getAllExecutives();

  res.json({
    hub: hub || null,
    isRunning: !!session,
    currentPhase: session?.phase || null,
    executives: executives.map(e => ({
      id: e.id,
      name: e.name,
      title: e.title,
      emoji: e.emoji,
      expertise: e.expertise,
      budgetPhilosophy: e.budgetPhilosophy,
    })),
  });
}));

const startSchema = z.object({
  budget: z.number().min(0).max(10000000),
  config: z.object({
    pace: z.enum(["careful", "balanced", "fast"]).default("balanced"),
    focusAreas: z.array(z.string()).default(["marketing", "growth", "monetization"]),
    maxIterations: z.number().min(1).max(50).default(5),
    webSearchEnabled: z.boolean().default(true),
  }).default({}),
  serperApiKey: z.string().optional(),
});

router.post("/:id/business-hub/start", asyncHandler(async (req, res) => {
  const projectId = req.params.id;
  const project = await storage.getProject(projectId);
  if (!project) {
    return res.status(404).json({ error: "Project not found" });
  }

  const parsed = startSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
  }

  try {
    const hub = await businessHubService.startSession(projectId, parsed.data.budget, parsed.data.config, parsed.data.serperApiKey);
    res.json({ hub, started: true });
  } catch (err: any) {
    res.status(409).json({ error: err.message });
  }
}));

router.post("/:id/business-hub/stop", asyncHandler(async (req, res) => {
  const projectId = req.params.id;
  await businessHubService.stopSession(projectId);
  res.json({ stopped: true });
}));

router.get("/:id/business-hub/stream", (req, res) => {
  const projectId = req.params.id;

  const sseConn = createSSEConnection(req, res, `business-hub-${projectId}`);
  if (!sseConn.isConnected()) return;

  const writer = {
    write(event: string, data: unknown) {
      sseConn.send(event, data);
    },
  };

  businessHubService.addSSEWriter(projectId, writer);

  sseConn.onClose(() => {
    businessHubService.removeSSEWriter(projectId, writer);
  });
});

router.get("/:id/business-hub/activities", asyncHandler(async (req, res) => {
  const projectId = req.params.id;
  const hub = await storage.getBusinessHub(projectId);
  if (!hub) {
    return res.json({ activities: [] });
  }

  const rawLimit = parseInt(req.query.limit as string) || 50;
  const limit = Math.max(1, Math.min(500, rawLimit));
  const rawOffset = parseInt(req.query.offset as string) || 0;
  const offset = Math.max(0, rawOffset);
  const activities = await storage.getHubActivities(hub.id, limit, offset);
  res.json({ activities });
}));

router.get("/:id/business-hub/deliverables", asyncHandler(async (req, res) => {
  const projectId = req.params.id;
  const hub = await storage.getBusinessHub(projectId);
  if (!hub) {
    return res.json({ deliverables: [] });
  }

  const type = req.query.type as string | undefined;
  const rawLimit = parseInt(req.query.limit as string) || 100;
  const limit = Math.max(1, Math.min(500, rawLimit));
  const rawOffset = parseInt(req.query.offset as string) || 0;
  const offset = Math.max(0, rawOffset);
  const deliverables = await storage.getHubDeliverables(hub.id, type, limit, offset);
  res.json({ deliverables });
}));

router.patch("/:id/business-hub/deliverables/:delivId", asyncHandler(async (req, res) => {
  const { delivId } = req.params;

  const updateSchema = z.object({
    status: z.enum(["draft", "approved", "executed"]).optional(),
    title: z.string().min(1).optional(),
    content: z.string().min(1).optional(),
  });

  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
  }

  const updated = await storage.updateHubDeliverable(delivId, parsed.data);
  if (!updated) {
    return res.status(404).json({ error: "Deliverable not found" });
  }

  res.json({ deliverable: updated });
}));

const budgetSchema = z.object({
  budget: z.number().min(0).max(10000000),
});

router.patch("/:id/business-hub/budget", asyncHandler(async (req, res) => {
  const projectId = req.params.id;
  const parsed = budgetSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
  }

  const hub = await storage.getBusinessHub(projectId);
  if (!hub) {
    return res.status(404).json({ error: "Business hub not found" });
  }

  const updated = await storage.updateBusinessHub(hub.id, { budget: parsed.data.budget });
  res.json({ hub: updated });
}));

export default router;
