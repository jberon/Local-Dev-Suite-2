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
