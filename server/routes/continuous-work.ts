import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../lib/async-handler";
import { continuousWorkService } from "../services/continuous-work.service";
import { createSSEConnection } from "../lib/sse";
import { logger } from "../lib/logger";
import { getErrorMessage } from "../lib/errors";

const configSchema = z.object({
  focusAreas: z.array(z.enum(["features", "documentation", "quality", "testing", "refactoring"])).optional(),
  pace: z.enum(["careful", "balanced", "fast"]).optional(),
  maxIterations: z.number().nullable().optional(),
  intervalSeconds: z.number().min(0).max(86400).nullable().optional(),
});

const router = Router();

router.post("/:id/continuous/start", asyncHandler(async (req, res) => {
  const projectId = String(req.params.id);
  const parsed = configSchema.safeParse(req.body || {});
  const config = parsed.success ? parsed.data : {};

  try {
    const session = await continuousWorkService.startSession(projectId, config);
    res.json({ success: true, session: sanitizeSession(session) });
  } catch (err) {
    const msg = getErrorMessage(err);
    const status = msg === "Project not found" ? 404 : 400;
    res.status(status).json({ error: msg });
  }
}));

router.post("/:id/continuous/pause", asyncHandler(async (req, res) => {
  const projectId = String(req.params.id);
  const session = continuousWorkService.pauseSession(projectId);
  if (!session) {
    return res.status(404).json({ error: "No active session found" });
  }
  res.json({ success: true, session: sanitizeSession(session) });
}));

router.post("/:id/continuous/resume", asyncHandler(async (req, res) => {
  const projectId = String(req.params.id);
  const session = continuousWorkService.resumeSession(projectId);
  if (!session) {
    return res.status(404).json({ error: "No paused session found" });
  }
  res.json({ success: true, session: sanitizeSession(session) });
}));

router.post("/:id/continuous/stop", asyncHandler(async (req, res) => {
  const projectId = String(req.params.id);
  const session = continuousWorkService.stopSession(projectId);
  if (!session) {
    return res.status(404).json({ error: "No session found" });
  }
  res.json({ success: true, session: sanitizeSession(session) });
}));

router.get("/:id/continuous/status", asyncHandler(async (req, res) => {
  const projectId = String(req.params.id);
  const session = continuousWorkService.getSession(projectId);
  if (!session) {
    return res.json({ active: false, phase: "idle" });
  }
  res.json({ active: session.phase !== "idle", session: sanitizeSession(session) });
}));

router.get("/:id/continuous/stream", asyncHandler(async (req, res) => {
  const projectId = String(req.params.id);
  const sse = createSSEConnection(req, res, `continuous-work-${projectId}`);

  if (!sse.isConnected()) return;

  continuousWorkService.addSSEConnection(projectId, sse);

  const session = continuousWorkService.getSession(projectId);
  if (session) {
    sse.send("session_state", sanitizeSession(session));
  } else {
    sse.send("session_state", { phase: "idle", iteration: 0, workLog: [] });
  }
}));

function sanitizeSession(session: any) {
  return {
    projectId: session.projectId,
    phase: session.phase,
    iteration: session.iteration,
    workLog: session.workLog.slice(-50),
    config: session.config,
    startedAt: session.startedAt,
    currentAction: session.currentAction,
    error: session.error,
  };
}

export default router;
