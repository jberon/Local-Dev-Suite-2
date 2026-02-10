import { getErrorMessage } from "../lib/errors";
import { Router, Request, Response } from "express";
import { z } from "zod";
import { gitPublishingService } from "../services/git-publishing.service";
import { fileStorageService } from "../services/file-storage.service";
import logger from "../lib/logger";
import { asyncHandler } from "../lib/async-handler";

const router = Router();

const providerSchema = z.enum(["github", "gitlab", "bitbucket"]);

router.post("/validate-token", asyncHandler(async (req: Request, res: Response) => {
  try {
    const { provider, token } = req.body;
    const validProvider = providerSchema.parse(provider);
    if (!token || typeof token !== "string") {
      return res.status(400).json({ error: "Token is required" });
    }
    const result = await gitPublishingService.validateToken(validProvider, token);
    res.json(result);
  } catch (err: unknown) {
    const msg = getErrorMessage(err);
    logger.error("Git validate-token error", { error: msg });
    res.status(400).json({ error: msg });
  }
}));

router.post("/repos", asyncHandler(async (req: Request, res: Response) => {
  try {
    const { provider, token } = req.body;
    const validProvider = providerSchema.parse(provider);
    if (!token) return res.status(400).json({ error: "Token is required" });
    const repos = await gitPublishingService.listRepos(validProvider, token);
    res.json({ repos });
  } catch (err: unknown) {
    const msg = getErrorMessage(err);
    logger.error("Git list-repos error", { error: msg });
    res.status(400).json({ error: msg });
  }
}));

router.post("/create-repo", asyncHandler(async (req: Request, res: Response) => {
  try {
    const { provider, token, name, isPrivate } = req.body;
    const validProvider = providerSchema.parse(provider);
    if (!token || !name) return res.status(400).json({ error: "Token and name are required" });
    const repo = await gitPublishingService.createRepo(validProvider, token, name, isPrivate !== false);
    if (!repo) return res.status(500).json({ error: "Failed to create repository" });
    res.json({ repo });
  } catch (err: unknown) {
    const msg = getErrorMessage(err);
    logger.error("Git create-repo error", { error: msg });
    res.status(400).json({ error: msg });
  }
}));

router.post("/push", asyncHandler(async (req: Request, res: Response) => {
  try {
    const { provider, token, owner, repo, projectId, commitMessage, branch } = req.body;
    const validProvider = providerSchema.parse(provider);
    if (!token || !owner || !repo || !projectId) {
      return res.status(400).json({ error: "Missing required fields: token, owner, repo, projectId" });
    }

    const projectFiles = await fileStorageService.listFiles(projectId);
    if (!projectFiles || projectFiles.length === 0) {
      return res.status(400).json({ error: "No files found for this project" });
    }

    const files = projectFiles.map((f) => ({
      path: f.path.startsWith("/") ? f.path.substring(1) : f.path,
      content: f.content,
    }));

    const message = commitMessage || `Update from LocalForge - ${new Date().toISOString().split("T")[0]}`;

    const result = await gitPublishingService.pushFiles(validProvider, token, owner, repo, files, message, branch);
    res.json(result);
  } catch (err: unknown) {
    const msg = getErrorMessage(err);
    logger.error("Git push error", { error: msg });
    res.status(500).json({ success: false, error: msg });
  }
}));

router.post("/config", asyncHandler(async (req: Request, res: Response) => {
  try {
    const { projectId, config } = req.body;
    if (!projectId || !config) return res.status(400).json({ error: "Missing projectId or config" });
    gitPublishingService.setConfig(projectId, config);
    res.json({ success: true });
  } catch (err: unknown) {
    const msg = getErrorMessage(err);
    res.status(400).json({ error: msg });
  }
}));

router.get("/config/:projectId", asyncHandler(async (req: Request, res: Response) => {
  try {
    const projectId = req.params.projectId as string;
    const config = gitPublishingService.getConfig(projectId);
    res.json({ config: config || null });
  } catch (err: unknown) {
    const msg = getErrorMessage(err);
    res.status(400).json({ error: msg });
  }
}));

export default router;
