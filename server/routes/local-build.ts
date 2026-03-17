import { Router, Request, Response } from "express";
import { localProjectBuilder, ProjectFile } from "../services/local-project-builder.service";
import { projectTemplateService } from "../services/project-template.service";
import { e2eTestRunnerService } from "../services/e2e-test-runner.service";
import { e2eTestGeneratorService } from "../services/e2e-test-generator.service";
import { eventBus } from "../lib/event-bus";
import { storage } from "../storage";
import { logger } from "../lib/logger";
import { asyncHandler } from "../lib/async-handler";
import type { GeneratedFile } from "@shared/schema";
import { getErrorMessage } from "../lib/errors";
import { createSSEConnection } from "../lib/sse";

const router = Router();

router.post("/:projectId/build", asyncHandler(async (req: Request, res: Response) => {
  try {
    const projectId = String(req.params.projectId);
    if (!projectId) {
      return res.status(400).json({ error: "Invalid project ID" });
    }

    const project = await storage.getProject(projectId);
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    const projectFiles = project.generatedFiles;
    if (!projectFiles || projectFiles.length === 0) {
      return res.status(400).json({ error: "No files found for this project" });
    }

    const files: ProjectFile[] = projectFiles.map((f: GeneratedFile) => ({
      path: f.path,
      content: f.content,
    }));

    const scaffoldedFiles = projectTemplateService.generateProjectScaffold(
      project.name,
      files
    );

    logger.info("Starting local build", { 
      projectId, 
      projectName: project.name, 
      fileCount: scaffoldedFiles.length 
    });

    const { port, projectPath } = await localProjectBuilder.buildAndRun(
      projectId,
      project.name,
      scaffoldedFiles
    );

    res.json({
      success: true,
      projectId,
      projectName: project.name,
      port,
      projectPath,
      url: `http://localhost:${port}`,
    });
  } catch (error: unknown) {
    logger.error("Local build failed", { projectId: req.params.projectId }, error instanceof Error ? error : new Error(getErrorMessage(error)));
    const projectId = String(req.params.projectId);
    res.status(500).json({ 
      error: "Build failed", 
      details: getErrorMessage(error),
      logs: localProjectBuilder.getStatus(projectId)?.logs || [],
    });
  }
}));

router.get("/:projectId/build-status", asyncHandler(async (req: Request, res: Response) => {
  const projectId = String(req.params.projectId);
  if (!projectId) {
    return res.status(400).json({ error: "Invalid project ID" });
  }

  const status = localProjectBuilder.getStatus(projectId);
  if (!status) {
    return res.json({ 
      projectId, 
      status: "idle", 
      logs: [] 
    });
  }

  res.json(status);
}));

router.post("/:projectId/hot-update", asyncHandler(async (req: Request, res: Response) => {
  try {
    const projectId = String(req.params.projectId);
    if (!projectId) {
      return res.status(400).json({ error: "Invalid project ID" });
    }

    const project = await storage.getProject(projectId);
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    const projectFiles = project.generatedFiles;
    if (!projectFiles || projectFiles.length === 0) {
      return res.status(400).json({ error: "No files found for this project" });
    }

    const files: ProjectFile[] = projectFiles.map((f: GeneratedFile) => ({
      path: f.path,
      content: f.content,
    }));

    const scaffoldedFiles = projectTemplateService.generateProjectScaffold(
      project.name,
      files
    );

    const result = await localProjectBuilder.hotUpdate(
      projectId,
      project.name,
      scaffoldedFiles
    );

    res.json({
      success: true,
      projectId,
      ...result,
    });
  } catch (error: unknown) {
    logger.error("Hot-update failed", { projectId: req.params.projectId }, error instanceof Error ? error : new Error(getErrorMessage(error)));
    res.status(500).json({
      error: "Hot-update failed",
      details: getErrorMessage(error),
    });
  }
}));

router.get("/:projectId/is-running", asyncHandler(async (req: Request, res: Response) => {
  const projectId = String(req.params.projectId);
  const isRunning = localProjectBuilder.isProjectRunning(projectId);
  const status = localProjectBuilder.getStatus(projectId);
  res.json({ 
    isRunning, 
    port: status?.port || null,
    status: status?.status || "idle",
  });
}));

router.post("/:projectId/stop-build", asyncHandler(async (req: Request, res: Response) => {
  const projectId = String(req.params.projectId);
  if (!projectId) {
    return res.status(400).json({ error: "Invalid project ID" });
  }

  await localProjectBuilder.stopProject(projectId);
  
  res.json({ 
    success: true, 
    projectId, 
    message: "Build stopped" 
  });
}));

router.get("/:projectId/build-logs", asyncHandler(async (req: Request, res: Response) => {
  const projectId = String(req.params.projectId);
  if (!projectId) {
    return res.status(400).json({ error: "Invalid project ID" });
  }

  const status = localProjectBuilder.getStatus(projectId);
  res.json({ 
    projectId, 
    logs: status?.logs || [] 
  });
}));

router.get("/:projectId/runtime-logs", asyncHandler(async (req: Request, res: Response) => {
  const projectId = String(req.params.projectId);
  if (!projectId) {
    return res.status(400).json({ error: "Invalid project ID" });
  }

  const sse = createSSEConnection(req, res, `runtime-logs:${projectId}`);

  const onLog = ({ projectId: logProjectId, message }: { projectId: string; message: string }) => {
    if (logProjectId === projectId) {
      sse.send("log", { message });
    }
  };

  const onStatus = ({ projectId: statusProjectId, status, port, error }: { projectId: string; status: string; port?: number; error?: string }) => {
    if (statusProjectId === projectId) {
      sse.send("status", { status, port, error });
    }
  };

  localProjectBuilder.on("log", onLog);
  localProjectBuilder.on("statusUpdate", onStatus);

  sse.onClose(() => {
    localProjectBuilder.off("log", onLog);
    localProjectBuilder.off("statusUpdate", onStatus);
  });

  const status = localProjectBuilder.getStatus(projectId);
  if (status) {
    sse.send("status", { status: status.status, port: status.port });
    const recentLogs = status.logs.slice(-20);
    for (const log of recentLogs) {
      sse.send("log", { message: log });
    }
  }
}));

router.get("/running", asyncHandler(async (_req: Request, res: Response) => {
  const running = localProjectBuilder.getAllRunningProjects();
  res.json({ projects: running });
}));

const activeBuildLocks = new Set<string>();

router.get("/:projectId/build-stream", asyncHandler(async (req: Request, res: Response) => {
  const projectId = String(req.params.projectId);
  if (!projectId) {
    return res.status(400).json({ error: "Invalid project ID" });
  }

  if (activeBuildLocks.has(projectId)) {
    const status = localProjectBuilder.getStatus(projectId);
    if (status && ["writing", "installing", "building", "running"].includes(status.status)) {
      return res.status(409).json({ error: "Build already in progress", status: status.status, port: status.port });
    }
  }

  activeBuildLocks.add(projectId);
  const sse = createSSEConnection(req, res, `build-stream:${projectId}`);

  const onLog = ({ projectId: logProjectId, message }: { projectId: string; message: string }) => {
    if (logProjectId === projectId) {
      sse.send("log", { message });
    }
  };

  const onStatus = ({ projectId: statusProjectId, status, port, error }: { projectId: string; status: string; port?: number; error?: string }) => {
    if (statusProjectId === projectId) {
      sse.send("status", { status, port, error });
    }
  };

  const onReady = ({ projectId: readyProjectId, port }: { projectId: string; port: number }) => {
    if (readyProjectId === projectId) {
      sse.send("ready", { port, url: `http://localhost:${port}` });

      (async () => {
        try {
          const proj = await storage.getProject(projectId);
          if (!proj || !proj.generatedFiles || proj.generatedFiles.length === 0) return;

          const projFiles = proj.generatedFiles.map((f: GeneratedFile) => ({
            path: f.path,
            content: f.content,
          }));

          const testCases = e2eTestGeneratorService.generateTests(projFiles, proj.name);
          if (testCases.length === 0) return;

          const url = `http://localhost:${port}`;

          eventBus.emit("e2e:started", {
            projectId,
            suiteId: `auto_${Date.now()}`,
            testCount: testCases.length,
          });

          sse.send("e2e-started", { testCount: testCases.length });

          const result = await e2eTestRunnerService.runTests(projectId, url, testCases);

          eventBus.emit("e2e:completed", {
            projectId,
            suiteId: result.suiteId,
            passed: result.passed,
            failed: result.failed,
            duration: result.duration,
            iteration: 1,
          });

          sse.send("e2e-completed", {
            suiteId: result.suiteId,
            passed: result.passed,
            failed: result.failed,
            duration: result.duration,
            results: result.results.map(r => ({
              testName: r.testName,
              passed: r.passed,
              error: r.error,
              duration: r.duration,
              consoleErrors: r.consoleErrors,
            })),
          });
        } catch (err) {
          logger.warn("Auto E2E tests failed", { projectId, error: getErrorMessage(err) });
          sse.send("e2e-error", { error: getErrorMessage(err) });
        }
      })();
    }
  };

  localProjectBuilder.on("log", onLog);
  localProjectBuilder.on("statusUpdate", onStatus);
  localProjectBuilder.on("serverReady", onReady);

  const releaseLock = () => activeBuildLocks.delete(projectId);
  const onBuildComplete = ({ projectId: pid, status: s }: { projectId: string; status: string }) => {
    if (pid === projectId && ["running", "error", "stopped"].includes(s)) {
      releaseLock();
    }
  };
  localProjectBuilder.on("statusUpdate", onBuildComplete);

  sse.onClose(() => {
    releaseLock();
    localProjectBuilder.off("log", onLog);
    localProjectBuilder.off("statusUpdate", onStatus);
    localProjectBuilder.off("statusUpdate", onBuildComplete);
    localProjectBuilder.off("serverReady", onReady);
  });

  const project = await storage.getProject(projectId);
  if (!project) {
    releaseLock();
    sse.send("error", { message: "Project not found" });
    sse.close();
    return;
  }

  const projectFiles = project.generatedFiles;
  if (!projectFiles || projectFiles.length === 0) {
    releaseLock();
    sse.send("error", { message: "No files found for this project" });
    sse.close();
    return;
  }

  const files: ProjectFile[] = projectFiles.map((f: GeneratedFile) => ({
    path: f.path,
    content: f.content,
  }));

  const scaffoldedFiles = projectTemplateService.generateProjectScaffold(
    project.name,
    files
  );

  sse.send("start", { fileCount: scaffoldedFiles.length });

  try {
    const { port, projectPath } = await localProjectBuilder.buildAndRun(
      projectId,
      project.name,
      scaffoldedFiles
    );

    let readyResolved = false;
    const cleanupReady = () => {
      if (!readyResolved) {
        readyResolved = true;
        clearTimeout(readyTimeout);
        localProjectBuilder.off("serverReady", waitForReady);
      }
    };

    const readyTimeout = setTimeout(() => {
      cleanupReady();
      sse.send("complete", { port, projectPath, url: `http://localhost:${port}` });
      sse.close();
    }, 30000);

    const waitForReady = ({ projectId: pid, port: readyPort }: { projectId: string; port: number }) => {
      if (pid === projectId) {
        cleanupReady();
        sse.send("complete", { port: readyPort, projectPath, url: `http://localhost:${readyPort}` });
        sse.close();
      }
    };
    localProjectBuilder.on("serverReady", waitForReady);

    sse.onClose(() => cleanupReady());

    const status = localProjectBuilder.getStatus(projectId);
    if (status && status.status === "running") {
      cleanupReady();
      sse.send("complete", { port, projectPath, url: `http://localhost:${port}` });
      sse.close();
    }
  } catch (error: unknown) {
    sse.send("error", { message: getErrorMessage(error) });
    sse.close();
  }
}));

export default router;
