import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { storage } from "../../storage";
import { promptDecompositionPipelineService } from "../../services/prompt-decomposition-pipeline.service";
import logger from "../../lib/logger";

const decomposeRequestSchema = z.object({
  prompt: z.string().min(1, "Prompt is required"),
});

const executeStepSchema = z.object({
  stepIndex: z.number().int().min(0),
});

const planStore = new Map<string, { projectId: string; plan: any }>();

export function registerDecomposeRoutes(router: Router): void {
  router.post("/:id/decompose", asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const project = await storage.getProject(projectId);
    if (!project) {
      return res.status(404).json({ error: "Project not found", projectId });
    }

    const parsed = decomposeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
    }

    const { prompt } = parsed.data;
    const result = promptDecompositionPipelineService.decomposePrompt(prompt);

    planStore.set(projectId, { projectId, plan: result.plan });

    logger.info("Decomposition plan created", {
      projectId,
      planId: result.plan.id,
      complexity: result.plan.complexity,
      stepCount: result.plan.steps.length,
    });

    return res.json(result);
  }));

  router.get("/:id/decomposition", asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const project = await storage.getProject(projectId);
    if (!project) {
      return res.status(404).json({ error: "Project not found", projectId });
    }

    const stored = planStore.get(projectId);
    if (!stored) {
      return res.json({ plan: null });
    }

    return res.json({ plan: stored.plan });
  }));

  router.post("/:id/decompose/execute-step", asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const project = await storage.getProject(projectId);
    if (!project) {
      return res.status(404).json({ error: "Project not found", projectId });
    }

    const parsed = executeStepSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request", details: parsed.error.errors });
    }

    const { stepIndex } = parsed.data;
    const stored = planStore.get(projectId);
    if (!stored || !stored.plan) {
      return res.status(404).json({ error: "No decomposition plan found for this project" });
    }

    const plan = stored.plan;
    if (stepIndex < 0 || stepIndex >= plan.steps.length) {
      return res.status(400).json({ error: "Invalid step index", maxIndex: plan.steps.length - 1 });
    }

    const step = plan.steps[stepIndex];

    const previousCode = plan.steps
      .filter((_: any, i: number) => i < stepIndex)
      .filter((s: any) => s.status === "completed" && s.generatedCode)
      .map((s: any) => s.generatedCode)
      .join("\n\n");

    const stepPrompt = promptDecompositionPipelineService.buildStepPrompt(step, previousCode, plan.originalPrompt);

    step.status = "in_progress";
    plan.currentStepIndex = stepIndex;

    logger.info("Executing decomposition step", {
      projectId,
      planId: plan.id,
      stepIndex,
      phase: step.phase,
      title: step.title,
    });

    return res.json({
      stepIndex,
      step,
      prompt: stepPrompt,
      validationCriteria: step.validationCriteria,
    });
  }));
}
