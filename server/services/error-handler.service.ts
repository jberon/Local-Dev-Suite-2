import { errorLearningService } from "./error-learning.service";
import { errorPreventionService } from "./error-prevention.service";
import { predictiveErrorPreventionService } from "./predictive-error-prevention.service";

export type { ErrorPattern, ErrorOccurrence, LearningInsight } from "./error-learning.service";
export type { ErrorCategory, PotentialError, PreventionResult, HistoricalError } from "./error-prevention.service";
export type { ErrorRiskPattern, PromptRiskAssessment } from "./predictive-error-prevention.service";

export {
  errorLearningService,
  errorPreventionService,
  predictiveErrorPreventionService,
};

class ErrorHandlerService {
  private static instance: ErrorHandlerService;

  static getInstance(): ErrorHandlerService {
    if (!ErrorHandlerService.instance) {
      ErrorHandlerService.instance = new ErrorHandlerService();
    }
    return ErrorHandlerService.instance;
  }

  get learning() {
    return errorLearningService;
  }

  get prevention() {
    return errorPreventionService;
  }

  get predictive() {
    return predictiveErrorPreventionService;
  }

  getStats() {
    return {
      errorLearning: errorLearningService.getStats(),
      errorPrevention: {
        patternStats: errorPreventionService.getPatternStats(),
      },
      predictiveErrorPrevention: predictiveErrorPreventionService.getStats(),
    };
  }
}

export const errorHandlerService = ErrorHandlerService.getInstance();
