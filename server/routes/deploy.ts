import { Router } from "express";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import { asyncHandler } from "../lib/async-handler";
import { logger } from "../lib/logger";
import { getErrorMessage } from "../lib/errors";
import { storage } from "../storage";
import { db } from "../db";
import { eq, desc, and } from "drizzle-orm";
import { deployments } from "@shared/schema";
import { deployProviderService } from "../services/deploy-provider.service";
import type { DeployStatus } from "../services/deploy-provider.service";

const router = Router();

router.get("/providers", asyncHandler(async (_req, res) => {
  const providers = deployProviderService.getSupportedProviders();
  res.json({ providers });
}));

const deployRequestSchema = z.object({
  provider: z.enum(["netlify", "railway"]),
  apiToken: z.string().min(1),
  projectName: z.string().optional(),
});

router.post("/:projectId/deploy", asyncHandler(async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const parsed = deployRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
    }

    const { provider, apiToken, projectName: customName } = parsed.data;

    const project = await storage.getProject(projectId);
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    const projectFiles = project.generatedFiles || [];
    if (projectFiles.length === 0) {
      return res.status(400).json({ error: "No files to deploy. Generate some code first." });
    }

    const deployId = uuidv4();
    const deployName = customName || project.name || "localforge-app";
    const now = Date.now();

    await db!.insert(deployments).values({
      id: deployId,
      projectId,
      provider,
      status: "pending",
      logs: [],
      createdAt: now,
      updatedAt: now,
    });

    const files = projectFiles.map((f: { path: string; content: string }) => ({
      path: f.path.startsWith("/") ? f.path.substring(1) : f.path,
      content: f.content,
    }));

    res.json({ deployId, status: "pending", message: "Deployment started" });

    (async () => {
      try {
        const result = await deployProviderService.deploy(
          projectId,
          files,
          deployName,
          provider,
          apiToken,
          async (status: DeployStatus, _message: string) => {
            try {
              await db!.update(deployments)
                .set({ status, updatedAt: Date.now() })
                .where(and(eq(deployments.id, deployId), eq(deployments.projectId, projectId)));
            } catch (e) {
              logger.warn("Failed to update deploy status", { deployId, error: getErrorMessage(e) });
            }
          }
        );

        await db!.update(deployments)
          .set({
            status: result.status,
            url: result.url || null,
            siteId: result.siteId || null,
            deployExternalId: result.deployId || null,
            error: result.error || null,
            logs: result.logs,
            updatedAt: Date.now(),
          })
          .where(and(eq(deployments.id, deployId), eq(deployments.projectId, projectId)));

        logger.info("Deployment completed", { deployId, projectId, provider, status: result.status });
      } catch (error: unknown) {
        const msg = getErrorMessage(error);
        logger.error("Deployment failed", { deployId, error: msg });
        await db!.update(deployments)
          .set({ status: "failed", error: msg, updatedAt: Date.now() })
          .where(and(eq(deployments.id, deployId), eq(deployments.projectId, projectId)));
      }
    })();
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/:projectId/deployments", asyncHandler(async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const rows = await db!.select()
      .from(deployments)
      .where(eq(deployments.projectId, projectId))
      .orderBy(desc(deployments.createdAt))
      .limit(20);
    res.json({ deployments: rows });
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/:projectId/deployments/:deployId", asyncHandler(async (req, res) => {
  try {
    const [row] = await db!.select()
      .from(deployments)
      .where(and(
        eq(deployments.id, req.params.deployId),
        eq(deployments.projectId, req.params.projectId)
      ))
      .limit(1);
    if (!row) {
      return res.status(404).json({ error: "Deployment not found" });
    }
    res.json(row);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.post("/:projectId/deployments/:deployId/redeploy", asyncHandler(async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const parsed = deployRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
    }

    const { provider, apiToken, projectName: customName } = parsed.data;

    const project = await storage.getProject(projectId);
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    const projectFiles = project.generatedFiles || [];
    if (projectFiles.length === 0) {
      return res.status(400).json({ error: "No files to deploy" });
    }

    const deployId = uuidv4();
    const deployName = customName || project.name || "localforge-app";
    const now = Date.now();

    await db!.insert(deployments).values({
      id: deployId,
      projectId,
      provider,
      status: "pending",
      logs: [],
      createdAt: now,
      updatedAt: now,
    });

    const files = projectFiles.map((f: { path: string; content: string }) => ({
      path: f.path.startsWith("/") ? f.path.substring(1) : f.path,
      content: f.content,
    }));

    res.json({ deployId, status: "pending", message: "Redeployment started" });

    (async () => {
      try {
        const result = await deployProviderService.deploy(
          projectId,
          files,
          deployName,
          provider,
          apiToken,
          async (status: DeployStatus) => {
            try {
              await db!.update(deployments)
                .set({ status, updatedAt: Date.now() })
                .where(and(eq(deployments.id, deployId), eq(deployments.projectId, projectId)));
            } catch (e) {
              logger.warn("Failed to update deploy status", { deployId, error: getErrorMessage(e) });
            }
          }
        );

        await db!.update(deployments)
          .set({
            status: result.status,
            url: result.url || null,
            siteId: result.siteId || null,
            deployExternalId: result.deployId || null,
            error: result.error || null,
            logs: result.logs,
            updatedAt: Date.now(),
          })
          .where(and(eq(deployments.id, deployId), eq(deployments.projectId, projectId)));
      } catch (error: unknown) {
        const msg = getErrorMessage(error);
        await db!.update(deployments)
          .set({ status: "failed", error: msg, updatedAt: Date.now() })
          .where(and(eq(deployments.id, deployId), eq(deployments.projectId, projectId)));
      }
    })();
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.delete("/:projectId/deployments/:deployId", asyncHandler(async (req, res) => {
  try {
    const [row] = await db!.select()
      .from(deployments)
      .where(and(
        eq(deployments.id, req.params.deployId),
        eq(deployments.projectId, req.params.projectId)
      ))
      .limit(1);

    if (!row) {
      return res.status(404).json({ error: "Deployment not found" });
    }

    if (row.siteId && req.body.apiToken) {
      try {
        await deployProviderService.teardown(
          row.provider as any,
          row.siteId,
          req.body.apiToken
        );
      } catch (e) {
        logger.warn("Failed to teardown remote site", { error: getErrorMessage(e) });
      }
    }

    await db!.delete(deployments).where(and(
      eq(deployments.id, req.params.deployId),
      eq(deployments.projectId, req.params.projectId)
    ));
    res.json({ success: true });
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

export default router;
