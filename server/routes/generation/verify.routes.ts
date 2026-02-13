import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { generateAndVerifyService } from "../../services/generate-and-verify.service";
import { storage } from "../../storage";
import { createSSEConnection } from "../../lib/sse";
import { logger } from "../../lib/logger";
import { getErrorMessage } from "../../lib/errors";
import { chatRateLimit } from "../../middleware/rate-limiter";
import { validateCodeSyntax } from "./shared";

export function registerVerifyRoutes(router: Router): void {
  router.post("/:id/verify", chatRateLimit, asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const project = await storage.getProject(projectId);
    if (!project) return res.status(404).json({ error: "Project not found" });

    const settings = req.body.settings || {};
    const code = project.generatedCode || "";
    const files = (project.generatedFiles as Array<{ path: string; content: string }>) || [];

    const sse = createSSEConnection(req, res, "verify");
    const writer = {
      write(data: Record<string, any>) { sse.sendData(data); },
      isConnected() { return sse.isConnected(); },
    };

    try {
      const result = await generateAndVerifyService.generateAndVerify(projectId, code, files, settings, writer);

      if (result.success && result.code) {
        await storage.updateProject(projectId, { generatedCode: result.code });
        if (result.files) {
          await storage.updateProject(projectId, { generatedFiles: result.files });
        }
      }

      writer.write({ type: "verify-complete", ...result });
    } catch (error) {
      logger.error("Verify error", {}, error instanceof Error ? error : new Error(getErrorMessage(error)));
      writer.write({ type: "error", error: getErrorMessage(error) });
    }

    sse.close();
  }));

  router.get("/:id/verify-status", asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const project = await storage.getProject(projectId);
    if (!project) return res.status(404).json({ error: "Project not found" });

    const code = project.generatedCode || "";
    const validation = validateCodeSyntax(code, { requireRenderCall: true });

    res.json({
      projectId,
      valid: validation.valid,
      errors: validation.errors,
      suggestions: validation.suggestions,
    });
  }));
}
