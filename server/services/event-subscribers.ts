import { eventBus } from "../lib/event-bus";
import { lazyService } from "../lib/lazy-service";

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
    } catch {}
  });

  eventBus.on("generation:failed", (payload) => {
    try {
      services.runtimeFeedback.stopSession(payload.projectId);
    } catch {}
  });

  eventBus.on("feedback:received", (payload) => {
    try {
      if (payload.type === "success" && payload.code) {
        services.feedbackLearning.recordSuccessfulGeneration(payload.projectId, payload.code);
      }
    } catch {}
  });

  eventBus.on("error:detected", (payload) => {
    try {
      services.errorLearning.recordError({
        errorMessage: payload.error,
        code: payload.code || "",
        timestamp: new Date(),
        wasFixed: false,
      });
    } catch {}
  });
}
