import { BaseService } from "../lib/base-service";

interface BudgetConfig {
  enabled: boolean;
  maxTokens: number;
}

interface BudgetResult {
  recommendation: "continue" | "wrap-up" | "stop";
  used: number;
  remaining: number;
  allocated: number;
}

interface SessionMetrics {
  tokenCount: number;
  elapsedMs: number;
  qualityScore: number;
}

class StreamingSession {
  id: string;
  taskType: string;
  maxTokens: number;
  private content = "";
  private tokenCount = 0;
  private startedAt = Date.now();

  constructor(id: string, taskType: string, maxTokens: number) {
    this.id = id;
    this.taskType = taskType;
    this.maxTokens = maxTokens;
  }

  processChunk(text: string): BudgetResult {
    this.content += text;
    this.tokenCount = Math.ceil(this.content.length / 4);

    const used = this.tokenCount;
    const remaining = Math.max(0, this.maxTokens - used);
    const ratio = used / this.maxTokens;

    let recommendation: "continue" | "wrap-up" | "stop" = "continue";
    if (ratio >= 1.0) recommendation = "stop";
    else if (ratio >= 0.85) recommendation = "wrap-up";

    return { recommendation, used, remaining, allocated: this.maxTokens };
  }

  getContent(): string {
    return this.content;
  }

  getMetrics(): {
    tokenCount: number;
    elapsedMs: number;
    qualityScore: number;
    shouldContinue: boolean;
    warnings: string[];
  } {
    const elapsedMs = Date.now() - this.startedAt;
    const ratio = this.tokenCount / this.maxTokens;
    const qualityScore = Math.min(1, Math.max(0, 1 - (ratio > 1 ? 0.5 : 0)));

    const warnings: string[] = [];
    if (ratio >= 0.85) warnings.push("Approaching token limit");
    if (ratio >= 1.0) warnings.push("Token limit exceeded");

    return {
      tokenCount: this.tokenCount,
      elapsedMs,
      qualityScore,
      shouldContinue: ratio < 1.0,
      warnings,
    };
  }
}

class StreamingBudgetService extends BaseService {
  private static instance: StreamingBudgetService;
  private config: BudgetConfig = { enabled: true, maxTokens: 4096 };
  private sessions: Map<string, StreamingSession> = new Map();

  private constructor() {
    super("StreamingBudgetService");
  }

  static getInstance(): StreamingBudgetService {
    if (!StreamingBudgetService.instance) {
      StreamingBudgetService.instance = new StreamingBudgetService();
    }
    return StreamingBudgetService.instance;
  }

  destroy(): void {
    this.sessions.clear();
  }

  configure(partial: Partial<BudgetConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  isEnabled(): boolean {
    return this.config.enabled;
  }

  startSession(id: string, taskType: string, maxTokens?: number): StreamingSession {
    const session = new StreamingSession(id, taskType, maxTokens ?? this.config.maxTokens);
    this.sessions.set(id, session);
    return session;
  }

  getSession(id: string): StreamingSession | undefined {
    return this.sessions.get(id);
  }

  endSession(id: string): SessionMetrics | null {
    const session = this.sessions.get(id);
    if (!session) return null;
    const metrics = session.getMetrics();
    this.sessions.delete(id);
    return {
      tokenCount: metrics.tokenCount,
      elapsedMs: metrics.elapsedMs,
      qualityScore: metrics.qualityScore,
    };
  }

  processChunk(sessionId: string, text: string): BudgetResult {
    const session = this.sessions.get(sessionId);
    if (!session) return { recommendation: "continue", used: 0, remaining: 0, allocated: 0 };
    return session.processChunk(text);
  }

  getActiveSessions(): number {
    return this.sessions.size;
  }
}

export const streamingBudgetService = StreamingBudgetService.getInstance();
