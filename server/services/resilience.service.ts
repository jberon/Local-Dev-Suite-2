import { getErrorMessage } from "../lib/errors";
import logger from "../lib/logger";
import { BaseService, ManagedMap } from "../lib/base-service";
import { circuitBreakerRegistry, type CircuitState } from "../lib/circuit-breaker";

export type { CircuitState } from "../lib/circuit-breaker";

interface CircuitBreakerConfig {
  failureThreshold: number;
  recoveryTimeout: number;
  successThreshold: number;
}

interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  jitterFactor: number;
}

export class ResilienceService extends BaseService {
  private static instance: ResilienceService;
  
  private defaultRetryConfig: RetryConfig = {
    maxRetries: 3,
    baseDelayMs: 1000,
    maxDelayMs: 30000,
    jitterFactor: 0.3,
  };

  private constructor() {
    super("ResilienceService");
    this.bulkheads = this.createManagedMap<string, { active: number; queued: number; waiters: Array<() => void>; lastUsed: number }>({ maxSize: 100, strategy: "lru" });
  }

  static getInstance(): ResilienceService {
    if (!ResilienceService.instance) {
      ResilienceService.instance = new ResilienceService();
    }
    return ResilienceService.instance;
  }

  canExecute(key: string, _config?: Partial<CircuitBreakerConfig>): boolean {
    return circuitBreakerRegistry.canExecute(key);
  }

  recordSuccess(key: string, _config?: Partial<CircuitBreakerConfig>): void {
    circuitBreakerRegistry.recordSuccess(key);
  }

  recordFailure(key: string, _error: Error, _config?: Partial<CircuitBreakerConfig>): void {
    circuitBreakerRegistry.recordFailure(key);
  }

  getCircuitState(key: string): CircuitState {
    return circuitBreakerRegistry.getCircuitState(key);
  }

  resetCircuit(key: string): void {
    circuitBreakerRegistry.resetCircuit(key);
    this.log("Circuit breaker reset", { key });
  }

  calculateBackoff(attempt: number, config?: Partial<RetryConfig>): number {
    const cfg = { ...this.defaultRetryConfig, ...config };
    
    const exponentialDelay = cfg.baseDelayMs * Math.pow(2, attempt - 1);
    const cappedDelay = Math.min(exponentialDelay, cfg.maxDelayMs);
    
    const jitter = cappedDelay * cfg.jitterFactor * (Math.random() * 2 - 1);
    const finalDelay = Math.max(0, cappedDelay + jitter);
    
    return Math.round(finalDelay);
  }

  async withRetry<T>(
    operation: () => Promise<T>,
    options?: {
      key?: string;
      retryConfig?: Partial<RetryConfig>;
      circuitConfig?: Partial<CircuitBreakerConfig>;
      onRetry?: (attempt: number, error: Error, delay: number) => void;
      shouldRetry?: (error: Error) => boolean;
    }
  ): Promise<T> {
    const key = options?.key || "default";
    const retryConfig = { ...this.defaultRetryConfig, ...options?.retryConfig };
    const shouldRetry = options?.shouldRetry || this.isRetryableError;

    let lastError: Error = new Error("Operation failed");

    for (let attempt = 1; attempt <= retryConfig.maxRetries + 1; attempt++) {
      if (!this.canExecute(key, options?.circuitConfig)) {
        throw new Error(`Circuit breaker open for ${key}`);
      }

      try {
        const result = await operation();
        this.recordSuccess(key, options?.circuitConfig);
        return result;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(getErrorMessage(error));
        
        this.recordFailure(key, lastError, options?.circuitConfig);

        if (attempt > retryConfig.maxRetries || !shouldRetry(lastError)) {
          throw lastError;
        }

        const delay = this.calculateBackoff(attempt, retryConfig);
        
        if (options?.onRetry) {
          options.onRetry(attempt, lastError, delay);
        } else {
          logger.debug("Retrying operation", { key, attempt, delay, error: lastError.message });
        }

        await this.sleep(delay);
      }
    }

    throw lastError;
  }

  private isRetryableError(error: Error): boolean {
    const message = error.message.toLowerCase();
    
    if (message.includes("invalid api key") ||
        message.includes("authentication") ||
        message.includes("authorization") ||
        message.includes("not found") ||
        message.includes("bad request")) {
      return false;
    }

    if (message.includes("timeout") ||
        message.includes("connection") ||
        message.includes("econnrefused") ||
        message.includes("econnreset") ||
        message.includes("rate limit") ||
        message.includes("503") ||
        message.includes("502") ||
        message.includes("429")) {
      return true;
    }

    return true;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async withTimeout<T>(
    operation: () => Promise<T>,
    timeoutMs: number,
    timeoutMessage?: string
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(timeoutMessage || `Operation timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      operation()
        .then(result => {
          clearTimeout(timer);
          resolve(result);
        })
        .catch(error => {
          clearTimeout(timer);
          reject(error);
        });
    });
  }

  async withBulkhead<T>(
    operation: () => Promise<T>,
    options: {
      key: string;
      maxConcurrent: number;
      maxQueue: number;
      timeoutMs?: number;
    }
  ): Promise<T> {
    const { key, maxConcurrent, maxQueue, timeoutMs = 60000 } = options;
    
    const bulkhead = this.getBulkhead(key, maxConcurrent, maxQueue);
    
    if (bulkhead.active >= maxConcurrent && bulkhead.queued >= maxQueue) {
      throw new Error(`Bulkhead ${key} is full (active: ${bulkhead.active}, queued: ${bulkhead.queued})`);
    }

    if (bulkhead.active >= maxConcurrent) {
      bulkhead.queued++;
      await this.waitForSlot(key, timeoutMs);
      bulkhead.queued--;
    }

    bulkhead.active++;
    try {
      return await operation();
    } finally {
      bulkhead.active--;
      this.notifySlotAvailable(key);
    }
  }

  private bulkheads: ManagedMap<string, { active: number; queued: number; waiters: Array<() => void>; lastUsed: number }>;

  private getBulkhead(key: string, _maxConcurrent: number, _maxQueue: number) {
    if (!this.bulkheads.has(key)) {
      this.bulkheads.set(key, { active: 0, queued: 0, waiters: [], lastUsed: Date.now() });
    }
    const bh = this.bulkheads.get(key)!;
    bh.lastUsed = Date.now();
    return bh;
  }

  private waitForSlot(key: string, timeoutMs: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const bulkhead = this.bulkheads.get(key)!;
      const timer = setTimeout(() => {
        const idx = bulkhead.waiters.indexOf(resolve);
        if (idx !== -1) bulkhead.waiters.splice(idx, 1);
        reject(new Error(`Bulkhead ${key} wait timeout`));
      }, timeoutMs);

      bulkhead.waiters.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  private notifySlotAvailable(key: string): void {
    const bulkhead = this.bulkheads.get(key);
    if (bulkhead && bulkhead.waiters.length > 0) {
      const waiter = bulkhead.waiters.shift();
      if (waiter) waiter();
    }
  }

  getStats(): {
    circuitBreakers: Record<string, { state: CircuitState; failures: number; successes: number; lastFailure: number | null; lastStateChange: number }>;
    bulkheads: Record<string, { active: number; queued: number }>;
  } {
    const circuits = circuitBreakerRegistry.getStats();

    const bulkheads: Record<string, { active: number; queued: number }> = {};
    this.bulkheads.forEach((value, key) => {
      bulkheads[key] = { active: value.active, queued: value.queued };
    });

    return { circuitBreakers: circuits, bulkheads };
  }

  destroy(): void {
    this.bulkheads.clear();
    this.log("ResilienceService destroyed");
  }
}

export const resilienceService = ResilienceService.getInstance();
