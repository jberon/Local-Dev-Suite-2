import type { Express } from "express";
import { createServer, type Server } from "http";

import projectRoutes from "./routes/projects";
import fileRoutes from "./routes/files";
import versionRoutes from "./routes/versions";
import packageRoutes from "./routes/package";
import llmRoutes from "./routes/llm";
import analyticsRoutes from "./routes/analytics";
import generationRoutes from "./routes/generation";
import dreamTeamRoutes from "./routes/dream-team";
import healthRoutes from "./routes/health";
import databaseRoutes from "./routes/database";
import optimizationRoutes from "./routes/optimization";
import localBuildRoutes from "./routes/local-build";
import intelligenceRoutes from "./routes/intelligence";
import runtimeRoutes from "./routes/runtime";
import discussionRoutes from "./routes/discussion";
import templateRoutes from "./routes/templates";
import parallelRoutes from "./routes/parallel";
import intelligenceV2Routes from "./routes/intelligence-v2";
import gitPublishingRoutes from "./routes/git-publishing";
import agentQueueRoutes from "./routes/agent-queue";
import budgetRoutes from "./routes/budget";
import { apiRateLimiter } from "./middleware/rate-limit";
import { correlationIdMiddleware } from "./lib/correlation-id";
import { requestMetrics } from "./middleware/request-metrics";

// =============================================================================
// API Route Registry — grouped by domain
// =============================================================================
// Project Domain:    /api/projects (CRUD, files, versions, packages, budgets, generation)
// LLM Domain:        /api/llm, /api/discussion
// Analytics Domain:  /api/analytics
// Agent Domain:      /api/v1/agent-queue, /api/dream-team, /api/parallel
// Infrastructure:    /api/health, /api/database
// Intelligence:      /api/intelligence (merged with v2)
// Build:             /api/local-build, /api/optimization, /api/runtime
// Integration:       /api/git, /api/templates
// =============================================================================

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.use(requestMetrics);

  // --- Infrastructure ---
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "healthy",
      uptime: process.uptime(),
      timestamp: Date.now(),
      version: "1.0.0",
    });
  });

  // --- Project Domain ---
  app.use("/api/projects", apiRateLimiter, projectRoutes);
  app.use("/api/projects", apiRateLimiter, fileRoutes);
  app.use("/api/projects", apiRateLimiter, versionRoutes);
  app.use("/api/projects", apiRateLimiter, packageRoutes);
  app.use("/api/projects", apiRateLimiter, budgetRoutes);
  app.use("/api/projects", apiRateLimiter, generationRoutes);
  
  // --- LLM Domain ---
  app.use("/api/llm", apiRateLimiter, llmRoutes);
  app.use("/api/discussion", apiRateLimiter, discussionRoutes);

  // --- Analytics Domain ---
  app.use("/api/analytics", apiRateLimiter, analyticsRoutes);
  
  // --- Agent Domain ---
  app.use("/api/dream-team", apiRateLimiter, dreamTeamRoutes);
  app.use("/api/parallel", apiRateLimiter, parallelRoutes);

  // V1 versioned path (preferred)
  app.use("/api/v1/agent-queue", correlationIdMiddleware, apiRateLimiter, agentQueueRoutes);

  // Backward-compatible path (deprecated, will be removed in v2)
  app.use("/api/agent-queue", (req, res, next) => {
    res.setHeader("X-API-Deprecation", "Use /api/v1/agent-queue/* instead");
    next();
  }, correlationIdMiddleware, apiRateLimiter, agentQueueRoutes);

  // --- Infrastructure ---
  app.use("/api/health", healthRoutes);
  app.use("/api/database", apiRateLimiter, databaseRoutes);
  
  // --- Intelligence (v1 + v2 merged under single path) ---
  app.use("/api/intelligence", apiRateLimiter, intelligenceRoutes);
  app.use("/api/intelligence", apiRateLimiter, intelligenceV2Routes);

  // Backward-compatible path (deprecated, use /api/intelligence/* instead)
  app.use("/api/intelligence-v2", (req, res, next) => {
    res.setHeader("X-API-Deprecation", "Use /api/intelligence/* instead");
    next();
  }, apiRateLimiter, intelligenceV2Routes);

  // --- Build ---
  app.use("/api/optimization", apiRateLimiter, optimizationRoutes);
  app.use("/api/local-build", apiRateLimiter, localBuildRoutes);
  app.use("/api/runtime", apiRateLimiter, runtimeRoutes);

  // --- Integration ---
  app.use("/api/templates", apiRateLimiter, templateRoutes);
  app.use("/api/git", apiRateLimiter, gitPublishingRoutes);

  return httpServer;
}
