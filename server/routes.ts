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
import { apiRateLimiter } from "./middleware/rate-limit";
import { correlationIdMiddleware } from "./lib/correlation-id";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "healthy",
      uptime: process.uptime(),
      timestamp: Date.now(),
      version: "1.0.0",
    });
  });

  app.use("/api/projects", apiRateLimiter, projectRoutes);
  
  app.use("/api/projects", apiRateLimiter, fileRoutes);
  
  app.use("/api/projects", apiRateLimiter, versionRoutes);
  
  app.use("/api/projects", apiRateLimiter, packageRoutes);
  
  app.use("/api/projects", apiRateLimiter, generationRoutes);
  
  app.use("/api/llm", apiRateLimiter, llmRoutes);
  
  app.use("/api/analytics", apiRateLimiter, analyticsRoutes);
  
  app.use("/api/dream-team", apiRateLimiter, dreamTeamRoutes);
  
  app.use("/api/health", healthRoutes);
  
  app.use("/api/database", apiRateLimiter, databaseRoutes);
  
  app.use("/api/optimization", apiRateLimiter, optimizationRoutes);
  
  app.use("/api/local-build", apiRateLimiter, localBuildRoutes);
  
  app.use("/api/intelligence", apiRateLimiter, intelligenceRoutes);
  
  app.use("/api/runtime", apiRateLimiter, runtimeRoutes);
  
  app.use("/api/discussion", apiRateLimiter, discussionRoutes);

  app.use("/api/templates", apiRateLimiter, templateRoutes);

  app.use("/api/parallel", apiRateLimiter, parallelRoutes);

  app.use("/api/intelligence-v2", apiRateLimiter, intelligenceV2Routes);

  app.use("/api/git", apiRateLimiter, gitPublishingRoutes);

  app.use("/api/agent-queue", correlationIdMiddleware, apiRateLimiter, agentQueueRoutes);

  return httpServer;
}
