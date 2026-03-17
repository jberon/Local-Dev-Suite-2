import { eventBus } from "../lib/event-bus";
import { lazyService } from "../lib/lazy-service";
import { logger } from "../lib/logger";

const getLazyServices = () => ({
  runtimeFeedback: lazyService(() => {
    const { runtimeFeedbackService } = require("./feedback-manager.service");
    return runtimeFeedbackService;
  }),
  feedbackLearning: lazyService(() => {
    const { feedbackLearningService } = require("./feedback-manager.service");
    return feedbackLearningService;
  }),
  errorLearning: lazyService(() => {
    const { errorLearningService } = require("./error-handler.service");
    return errorLearningService;
  }),
  securityScanner: lazyService(() => {
    const { securityScannerService } = require("./security-scanner.service");
    return securityScannerService;
  }),
});

export function registerEventSubscribers(): void {
  const services = getLazyServices();

  eventBus.on("generation:completed", (payload) => {
    try {
      services.runtimeFeedback.stopSession(payload.projectId);
    } catch (err: unknown) {
      logger.warn("Failed to stop runtime feedback session", { error: err instanceof Error ? err.message : String(err) });
    }
  });

  eventBus.on("generation:failed", (payload) => {
    try {
      services.runtimeFeedback.stopSession(payload.projectId);
    } catch (err: unknown) {
      logger.warn("Failed to stop runtime feedback session on error", { error: err instanceof Error ? err.message : String(err) });
    }
  });

  eventBus.on("feedback:received", (payload) => {
    try {
      if (payload.type === "success" && payload.code) {
        services.feedbackLearning.recordSuccessfulGeneration(payload.projectId, payload.code);
      }
    } catch (err: unknown) {
      logger.warn("Failed to record successful generation", { error: err instanceof Error ? err.message : String(err) });
    }
  });

  eventBus.on("generation:completed", (payload) => {
    if (!payload.projectId) return;
    (async () => {
      try {
        const { storage } = require("../storage");
        const scanner = services.securityScanner;
        const project = await storage.getProject(payload.projectId);
        if (!project) return;

        const files = project.generatedFiles && project.generatedFiles.length > 0
          ? project.generatedFiles.map((f: { path: string; content: string }) => ({ path: f.path, content: f.content }))
          : project.generatedCode
            ? [{ path: "app.tsx", content: project.generatedCode }]
            : [];

        if (files.length === 0) return;

        const result = scanner.scanFiles(payload.projectId, files);
        const fingerprints = await storage.getSecurityFindingFingerprints(payload.projectId);
        await storage.clearUndismissedSecurityFindings(payload.projectId);

        for (const finding of result.findings) {
          const fp = `${finding.ruleId}::${finding.filePath || ""}::${finding.line || 0}`;
          if (fingerprints.get(fp)) continue;
          await storage.createSecurityFinding({
            projectId: finding.projectId,
            ruleId: finding.ruleId,
            severity: finding.severity,
            category: finding.category,
            title: finding.title,
            description: finding.description,
            filePath: finding.filePath || undefined,
            line: finding.line || undefined,
            snippet: finding.snippet || undefined,
            suggestedFix: finding.suggestedFix || undefined,
            dismissed: false,
          });
        }

        if (result.findings.length > 0) {
          logger.info("Auto security scan completed", {
            projectId: payload.projectId,
            findings: result.findings.length,
            critical: result.criticalCount,
            high: result.highCount,
          });
        }
      } catch (err: unknown) {
        logger.warn("Failed to run auto security scan", { error: err instanceof Error ? err.message : String(err) });
      }
    })();
  });

  eventBus.on("error:detected", (payload) => {
    try {
      services.errorLearning.recordError({
        errorMessage: payload.error,
        code: payload.code || "",
        timestamp: new Date(),
        wasFixed: false,
      });
    } catch (err: unknown) {
      logger.warn("Failed to record error for learning", { error: err instanceof Error ? err.message : String(err) });
    }
  });
}
