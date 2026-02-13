import { feedbackLearningService } from "./feedback-learning.service";
import { feedbackLoopService } from "./feedback-loop.service";
import { runtimeFeedbackService } from "./runtime-feedback.service";
import { lazyService } from "../lib/lazy-service";

export type { LearnedPattern, LearningStats, FeedbackEntry } from "./feedback-learning.service";
export type { RuntimeError, RuntimeLog } from "./runtime-feedback.service";

export {
  feedbackLearningService,
  feedbackLoopService,
  runtimeFeedbackService,
};

class FeedbackManagerService {
  private static instance: FeedbackManagerService;

  static getInstance(): FeedbackManagerService {
    if (!FeedbackManagerService.instance) {
      FeedbackManagerService.instance = new FeedbackManagerService();
    }
    return FeedbackManagerService.instance;
  }

  get learning() {
    return feedbackLearningService;
  }

  get loop() {
    return feedbackLoopService;
  }

  get runtime() {
    return runtimeFeedbackService;
  }
}

export const feedbackManagerService = lazyService(() => FeedbackManagerService.getInstance());
