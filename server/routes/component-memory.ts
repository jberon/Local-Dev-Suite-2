import { Router } from "express";
import { componentMemoryService } from "../services/component-memory.service";
import { logger } from "../lib/logger";

const router = Router();

router.get("/", async (_req, res) => {
  try {
    const components = await componentMemoryService.getAllComponents();
    res.json(components);
  } catch (error: any) {
    logger.error("[component-memory] Failed to get components", { error: error.message });
    res.status(500).json({ error: "Failed to get components" });
  }
});

router.get("/starred", async (_req, res) => {
  try {
    const starred = await componentMemoryService.getStarredComponents();
    res.json(starred);
  } catch (error: any) {
    logger.error("[component-memory] Failed to get starred", { error: error.message });
    res.status(500).json({ error: "Failed to get starred components" });
  }
});

router.get("/recommendations", async (req, res) => {
  try {
    const prompt = (req.query.prompt as string) || "";
    const projectId = req.query.projectId as string | undefined;
    const limit = parseInt(req.query.limit as string) || 5;

    if (!prompt.trim()) {
      return res.json([]);
    }

    const recommendations = await componentMemoryService.getRecommendations(prompt, projectId, limit);
    res.json(recommendations);
  } catch (error: any) {
    logger.error("[component-memory] Failed to get recommendations", { error: error.message });
    res.status(500).json({ error: "Failed to get recommendations" });
  }
});

router.post("/:id/star", async (req, res) => {
  try {
    const result = await componentMemoryService.toggleStar(req.params.id);
    if (!result) {
      return res.status(404).json({ error: "Component not found" });
    }
    res.json(result);
  } catch (error: any) {
    logger.error("[component-memory] Failed to toggle star", { error: error.message });
    res.status(500).json({ error: "Failed to toggle star" });
  }
});

router.post("/track", async (req, res) => {
  try {
    const { projectId, projectName, files } = req.body;
    if (!projectId || !projectName || !Array.isArray(files)) {
      return res.status(400).json({ error: "Missing projectId, projectName, or files" });
    }

    await componentMemoryService.trackProjectComponents(projectId, projectName, files);
    res.json({ success: true });
  } catch (error: any) {
    logger.error("[component-memory] Failed to track components", { error: error.message });
    res.status(500).json({ error: "Failed to track components" });
  }
});

router.post("/outcome", async (req, res) => {
  try {
    const { projectId, filePath, outcome } = req.body;
    const validOutcomes = ["kept", "modified", "regenerated"];
    if (!projectId || !filePath || !validOutcomes.includes(outcome)) {
      return res.status(400).json({ error: "Missing projectId, filePath, or valid outcome (kept/modified/regenerated)" });
    }

    await componentMemoryService.recordProjectOutcome(projectId, filePath, outcome);
    res.json({ success: true });
  } catch (error: any) {
    logger.error("[component-memory] Failed to record outcome", { error: error.message });
    res.status(500).json({ error: "Failed to record outcome" });
  }
});

router.post("/reuse-outcome", async (req, res) => {
  try {
    const { sourceComponentId, outcome } = req.body;
    const validOutcomes = ["kept", "modified", "regenerated"];
    if (!sourceComponentId || !validOutcomes.includes(outcome)) {
      return res.status(400).json({ error: "Missing sourceComponentId or valid outcome" });
    }

    await componentMemoryService.recordCrossProjectReuse(sourceComponentId, outcome);
    res.json({ success: true });
  } catch (error: any) {
    logger.error("[component-memory] Failed to record cross-project reuse", { error: error.message });
    res.status(500).json({ error: "Failed to record reuse outcome" });
  }
});

export default router;
