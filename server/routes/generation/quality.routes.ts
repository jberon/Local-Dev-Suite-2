import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { antiPatternLibraryService } from "../../services/anti-pattern-library.service";
import { errorPatternLearningService } from "../../services/error-pattern-learning.service";
import { smartFallbackService } from "../../services/smart-fallback.service";
import { runtimeValidationService } from "../../services/runtime-validation.service";
import { multiPassGenerationService } from "../../services/multi-pass-generation.service";
import { diffGenerationService } from "../../services/diff-generation.service";
import { z } from "zod";

export function registerQualityRoutes(router: Router): void {
  router.get("/anti-patterns", asyncHandler(async (req, res) => {
    const category = req.query.category as string | undefined;
    if (category) {
      return res.json(antiPatternLibraryService.getAntiPatternsByCategory(category));
    }
    return res.json(antiPatternLibraryService.getAllAntiPatterns());
  }));

  router.get("/error-profiles", asyncHandler(async (_req, res) => {
    return res.json(errorPatternLearningService.getAllProfiles());
  }));

  router.get("/error-profiles/:modelId", asyncHandler(async (req, res) => {
    const profile = errorPatternLearningService.getModelProfile(req.params.modelId);
    if (!profile) {
      return res.status(404).json({ error: "No profile found for this model" });
    }
    return res.json(profile);
  }));

  router.delete("/error-profiles/:modelId", asyncHandler(async (req, res) => {
    errorPatternLearningService.clearPatterns(req.params.modelId);
    return res.json({ success: true });
  }));

  router.get("/fallback/config", asyncHandler(async (_req, res) => {
    return res.json(smartFallbackService.getConfig());
  }));

  router.put("/fallback/config", asyncHandler(async (req, res) => {
    const schema = z.object({
      qualityThreshold: z.number().min(0).max(100).optional(),
      maxConsecutiveFailures: z.number().min(1).max(10).optional(),
      autoFallback: z.boolean().optional(),
      preferredProvider: z.enum(["openai", "groq", "together"]).nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid config", details: parsed.error.issues });
    }
    smartFallbackService.updateConfig(parsed.data);
    return res.json(smartFallbackService.getConfig());
  }));

  router.get("/fallback/metrics", asyncHandler(async (_req, res) => {
    return res.json(smartFallbackService.getMetrics());
  }));

  router.post("/validate-runtime", asyncHandler(async (req, res) => {
    const schema = z.object({ code: z.string().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Code is required" });
    }
    const result = runtimeValidationService.validateRuntime(parsed.data.code);
    return res.json(result);
  }));

  router.post("/validate-runtime/client-script", asyncHandler(async (req, res) => {
    const schema = z.object({ code: z.string().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Code is required" });
    }
    const script = runtimeValidationService.generateClientValidationScript(parsed.data.code);
    return res.json(script);
  }));

  router.post("/analyze-diff", asyncHandler(async (req, res) => {
    const schema = z.object({
      prompt: z.string().min(1),
      existingCode: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Prompt and existingCode are required" });
    }
    const analysis = diffGenerationService.analyzeShouldUseDiff(parsed.data.prompt, parsed.data.existingCode);
    return res.json(analysis);
  }));

  router.post("/check-multipass", asyncHandler(async (req, res) => {
    const schema = z.object({ prompt: z.string().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Prompt is required" });
    }
    const shouldUse = multiPassGenerationService.shouldUseMultiPass(parsed.data.prompt);
    return res.json({ shouldUseMultiPass: shouldUse });
  }));
}
