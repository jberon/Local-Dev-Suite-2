import { Router } from "express";
import { storage } from "../../storage";
import { asyncHandler } from "../../lib/async-handler";

import { registerChatRoutes } from "./chat.routes.js";
import { registerPlanBuildRoutes } from "./plan-build.routes.js";
import { registerTeamRoutes } from "./team.routes.js";
import { registerTemplateComposeRoutes } from "./template-compose.routes.js";
import { registerVerifyRoutes } from "./verify.routes.js";
import { registerDecomposeRoutes } from "./decompose.routes.js";
import { registerQualityRoutes } from "./quality.routes.js";

export {
  MAX_AUTO_RETRY,
  ERROR_FIX_SYSTEM_PROMPT,
  validateCodeSyntax,
  isValidCodeResponse,
  attemptCodeFix,
  PLANNING_SYSTEM_PROMPT,
  chatRequestSchema,
  extractCodeFromLLMResponse,
  LLM_LIMITATION_PATTERNS,
  extractLLMLimitations,
  getModelForPhase,
} from "./shared";

export type { ValidationOptions, AutoFixResult } from "./shared";

const router = Router();

registerChatRoutes(router);
registerPlanBuildRoutes(router);
registerTeamRoutes(router);
registerTemplateComposeRoutes(router);
registerVerifyRoutes(router);
registerDecomposeRoutes(router);
registerQualityRoutes(router);

const generationSubpaths = ["chat", "refine", "generate-fullstack", "plan", "build", "dream-team", "production", "template-compose", "template-suggest", "templates", "verify", "verify-status", "decompose", "decomposition", "anti-patterns", "error-profiles", "fallback", "validate-runtime", "analyze-diff", "check-multipass"];

router.use("/:id/:subpath", asyncHandler(async (req, res, next) => {
  if (res.headersSent) {
    return next();
  }

  const subpath = String(req.params.subpath);
  if (!generationSubpaths.includes(subpath)) {
    return next();
  }
  
  const projectId = String(req.params.id);
  const project = await storage.getProject(projectId);
  
  if (!project) {
    return res.status(404).json({ error: "Project not found", projectId });
  }
  
  return res.status(404).json({ 
    error: "Unknown generation endpoint", 
    message: `No handler for ${req.method} /${subpath}`,
    projectId 
  });
}));

export default router;
