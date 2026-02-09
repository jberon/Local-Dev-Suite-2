import { Router } from "express";
import { storage } from "../storage";
import { insertProjectSchema } from "@shared/schema";
import { z } from "zod";
import archiver from "archiver";
import logger from "../lib/logger";
import { asyncHandler } from "../lib/async-handler";
import { generationTracker } from "../services/generation-tracker.service";
import { qualityScorecardService } from "../services/quality-scorecard.service";
import { getErrorMessage } from "../lib/errors";

const router = Router();

router.get("/", asyncHandler(async (req, res) => {
  try {
    if (req.query.full === "true") {
      const projects = await storage.getProjects();
      res.json(projects);
    } else {
      const summaries = await storage.getProjectSummaries();
      res.json(summaries);
    }
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/status/generations", asyncHandler(async (_req, res) => {
  try {
    const statuses = generationTracker.getAllStatuses();
    res.json({
      activeCount: generationTracker.getActiveCount(),
      statuses,
    });
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/:id/generation-status", asyncHandler(async (req, res) => {
  try {
    const status = generationTracker.getStatus(String(req.params.id));
    res.json(status);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/:id", asyncHandler(async (req, res) => {
  try {
    const project = await storage.getProject(req.params.id as string);
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }
    res.json(project);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.post("/", asyncHandler(async (req, res) => {
  try {
    const parsed = insertProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid project data", details: parsed.error.errors });
    }
    const project = await storage.createProject({
      name: parsed.data.name || "New Project",
      messages: parsed.data.messages || [],
      description: parsed.data.description,
    });
    res.json(project);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  try {
    const deleted = await storage.deleteProject(req.params.id as string);
    if (!deleted) {
      return res.status(404).json({ error: "Project not found" });
    }
    res.json({ success: true });
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

const updateProjectSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional(),
  generatedCode: z.string().optional(),
});

router.put("/:id", asyncHandler(async (req, res) => {
  try {
    const parsed = updateProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
    }

    const existing = await storage.getProject(req.params.id as string);
    if (!existing) {
      return res.status(404).json({ error: "Project not found" });
    }

    const project = await storage.updateProject(req.params.id as string, parsed.data);
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    res.json(project);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

const updateNameSchema = z.object({
  name: z.string().min(1).max(100),
});

router.patch("/:id/name", asyncHandler(async (req, res) => {
  try {
    const parsed = updateNameSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
    }

    const project = await storage.updateProject(req.params.id as string, {
      name: parsed.data.name,
    });

    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    res.json(project);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

const updateCodeSchema = z.object({
  generatedCode: z.string(),
});

router.patch("/:id/code", asyncHandler(async (req, res) => {
  try {
    const parsed = updateCodeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
    }

    const project = await storage.updateProject(req.params.id as string, {
      generatedCode: parsed.data.generatedCode,
    });

    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    res.json(project);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.post("/:id/duplicate", asyncHandler(async (req, res) => {
  try {
    const project = await storage.getProject(String(req.params.id));
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    const newProject = await storage.createProject({
      name: `${project.name} (copy)`,
      messages: [],
      description: project.description,
    });

    if (project.generatedCode) {
      await storage.updateProject(newProject.id, {
        generatedCode: project.generatedCode,
        generatedFiles: project.generatedFiles,
        dataModel: project.dataModel,
      });
    }

    const updated = await storage.getProject(newProject.id);
    res.json(updated);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/:id/quality-score", asyncHandler(async (req, res) => {
  try {
    const project = await storage.getProject(String(req.params.id));
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    const code = project.generatedCode || "";
    const prompt = project.lastPrompt || "";

    if (!code.trim()) {
      return res.json({
        compileCheck: { passed: false, errors: ["No code generated yet"] },
        renderCheck: { passed: false, errors: ["No code generated yet"] },
        promptMatchScore: 0,
        overallGrade: "F" as const,
        timestamp: new Date().toISOString(),
      });
    }

    const score = await qualityScorecardService.evaluate(code, prompt);
    res.json(score);
  } catch (error: unknown) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
}));

router.get("/:id/download", asyncHandler(async (req, res) => {
  try {
    const project = await storage.getProject(req.params.id as string);
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    const files = project.generatedFiles || [];
    if (files.length === 0) {
      return res.status(400).json({ error: "No files to download" });
    }

    const safeName = (project.name || "project").replace(/[^a-zA-Z0-9_-]/g, "_");

    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}.zip"`);

    const archive = archiver("zip", { zlib: { level: 9 } });

    archive.on("error", (err) => {
      logger.error("Archive error", { error: err.message, projectId: req.params.id });
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to create archive" });
      }
    });

    archive.pipe(res);

    for (const file of files) {
      if (file.path && file.content != null) {
        archive.append(file.content, { name: file.path });
      }
    }

    await archive.finalize();
  } catch (error: unknown) {
    if (!res.headersSent) {
      res.status(500).json({ error: getErrorMessage(error) });
    }
  }
}));

export default router;
