import { BaseService } from "../lib/base-service";
import logger from "../lib/logger";
import {
  autoFixLoopService,
  type AutoFixSession,
  type AutoFixStatus,
  type CodePatch,
  type FixAttempt,
  type FixContext,
  type FixStrategy as RuntimeFixStrategy,
  type RuntimeErrorContext,
} from "./auto-fix-loop.service";
import {
  closedLoopAutoFixService,
  type FixConfig,
  type FixStatistics,
  type FixStrategy as StaticFixStrategy,
  type StaticFixAttempt,
  type StaticFixResult,
  type StaticFixSession,
} from "./closed-loop-autofix.service";

export type {
  AutoFixSession,
  AutoFixStatus,
  CodePatch,
  FixAttempt,
  FixConfig,
  FixContext,
  FixStatistics,
  RuntimeErrorContext,
  RuntimeFixStrategy,
  StaticFixAttempt,
  StaticFixResult,
  StaticFixSession,
  StaticFixStrategy,
};

export interface UnifiedFixOptions {
  maxIterations?: number;
  filePath?: string;
  modelUsed?: string;
  staticConfig?: Partial<FixConfig>;
}

export interface UnifiedFixResult {
  staticResult?: StaticFixResult;
  runtimeSession?: AutoFixSession;
}

export interface UnifiedStats {
  runtime: {
    activeSessions: number;
  };
  static: FixStatistics;
}

class UnifiedAutoFixService extends BaseService {
  constructor() {
    super("UnifiedAutoFixService");
  }

  async fixRuntime(
    projectId: string,
    options: { maxIterations?: number } = {}
  ): Promise<AutoFixSession> {
    logger.info("Unified facade: delegating runtime fix", { service: this.serviceName, projectId });
    return autoFixLoopService.startAutoFixSession(projectId, options);
  }

  fixStatic(
    code: string,
    options: { filePath?: string; modelUsed?: string; config?: Partial<FixConfig> } = {}
  ): StaticFixResult {
    logger.info("Unified facade: delegating static fix", { service: this.serviceName, filePath: options.filePath });
    return closedLoopAutoFixService.validateAndFix(
      code,
      options.filePath,
      options.modelUsed,
      options.config
    );
  }

  async fixAll(
    projectId: string,
    code: string,
    options: UnifiedFixOptions = {}
  ): Promise<UnifiedFixResult> {
    logger.info("Unified facade: running fixAll (static then runtime)", {
      service: this.serviceName,
      projectId,
    });

    const staticResult = this.fixStatic(code, {
      filePath: options.filePath,
      modelUsed: options.modelUsed,
      config: options.staticConfig,
    });

    const runtimeSession = await this.fixRuntime(projectId, {
      maxIterations: options.maxIterations,
    });

    return { staticResult, runtimeSession };
  }

  getStats(): UnifiedStats {
    return { runtime: { activeSessions: 0 }, static: closedLoopAutoFixService.getStatistics() };
  }

  destroy(): void {
    this.log("UnifiedAutoFixService destroyed");
  }
}

export const unifiedAutoFixService = new UnifiedAutoFixService();
