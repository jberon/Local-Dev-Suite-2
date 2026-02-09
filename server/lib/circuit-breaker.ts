import logger from "./logger";
import { db } from "../db";
import { circuitBreakerState as cbTable } from "@shared/schema";
import { TIMING, LIMITS } from "./constants";

export type CircuitState = "closed" | "open" | "half-open";

interface CircuitBreakerConfig {
  failureThreshold: number;
  successThreshold: number;
  timeout: number;
  persist?: boolean;
  onStateChange?: (from: CircuitState, to: CircuitState) => void;
}

const DEFAULT_CONFIG: CircuitBreakerConfig = {
  failureThreshold: LIMITS.CIRCUIT_BREAKER_FAILURE_THRESHOLD,
  successThreshold: LIMITS.CIRCUIT_BREAKER_SUCCESS_THRESHOLD,
  timeout: TIMING.MEDIUM_TIMEOUT_MS,
  persist: false,
};

export class CircuitBreaker {
  private state: CircuitState = "closed";
  private failures = 0;
  private successes = 0;
  private lastFailureTime = 0;
  private readonly config: CircuitBreakerConfig;
  private name?: string;

  constructor(config: Partial<CircuitBreakerConfig> = {}, name?: string) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.name = name;
  }

  getState(): CircuitState {
    return this.state;
  }

  isAvailable(): boolean {
    if (this.state === "closed") return true;
    if (this.state === "open") {
      if (Date.now() - this.lastFailureTime >= this.config.timeout) {
        this.transitionTo("half-open");
        return true;
      }
      return false;
    }
    return true;
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (!this.isAvailable()) {
      throw new CircuitOpenError(
        `Circuit is open. Retry after ${Math.ceil((this.config.timeout - (Date.now() - this.lastFailureTime)) / 1000)}s`
      );
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  onSuccess(): void {
    this.failures = 0;
    if (this.state === "half-open") {
      this.successes++;
      if (this.successes >= this.config.successThreshold) {
        this.transitionTo("closed");
      }
    }
    if (this.config.persist) {
      this.persistState().catch(err =>
        logger.warn("Failed to persist circuit breaker state after success", { error: err instanceof Error ? err.message : String(err) })
      );
    }
  }

  onFailure(): void {
    this.lastFailureTime = Date.now();
    this.failures++;
    this.successes = 0;

    if (this.state === "half-open" || this.failures >= this.config.failureThreshold) {
      this.transitionTo("open");
    }
    if (this.config.persist) {
      this.persistState().catch(err =>
        logger.warn("Failed to persist circuit breaker state after failure", { error: err instanceof Error ? err.message : String(err) })
      );
    }
  }

  private transitionTo(newState: CircuitState): void {
    if (this.state !== newState) {
      const oldState = this.state;
      this.state = newState;
      if (newState === "closed") {
        this.failures = 0;
        this.successes = 0;
      }
      this.config.onStateChange?.(oldState, newState);
    }
  }

  reset(): void {
    this.state = "closed";
    this.failures = 0;
    this.successes = 0;
    this.lastFailureTime = 0;
  }

  getStats(): {
    state: CircuitState;
    failures: number;
    successes: number;
    lastFailureTime: number;
    timeout: number;
  } {
    return {
      state: this.state,
      failures: this.failures,
      successes: this.successes,
      lastFailureTime: this.lastFailureTime,
      timeout: this.config.timeout,
    };
  }

  private async persistState(): Promise<void> {
    if (!this.name) return;
    try {
      if (!db) return;
      const stateStr = this.state === "half-open" ? "halfOpen" : this.state;
      await db.insert(cbTable).values({
        modelId: this.name,
        failures: this.failures,
        lastFailure: this.lastFailureTime,
        state: stateStr,
      }).onConflictDoUpdate({
        target: cbTable.modelId,
        set: { failures: this.failures, lastFailure: this.lastFailureTime, state: stateStr },
      });
    } catch (err) {
      logger.warn("Failed to persist circuit breaker state", { error: err instanceof Error ? err.message : String(err) });
    }
  }

  async loadPersistedState(row: { failures: number; lastFailure: number; state: string }): Promise<void> {
    this.failures = row.failures;
    this.lastFailureTime = row.lastFailure;
    if (row.state === "halfOpen") {
      this.state = "half-open";
    } else if (row.state === "open" || row.state === "closed") {
      this.state = row.state;
    }
  }
}

export class CircuitBreakerRegistry {
  private breakers = new Map<string, CircuitBreaker>();
  private defaultConfig: Partial<CircuitBreakerConfig>;

  constructor(defaultConfig: Partial<CircuitBreakerConfig> = {}) {
    this.defaultConfig = defaultConfig;
  }

  private getOrCreate(key: string): CircuitBreaker {
    if (!this.breakers.has(key)) {
      this.breakers.set(key, new CircuitBreaker(this.defaultConfig, key));
    }
    return this.breakers.get(key)!;
  }

  canExecute(key: string): boolean {
    return this.getOrCreate(key).isAvailable();
  }

  recordSuccess(key: string): void {
    this.getOrCreate(key).onSuccess();
  }

  recordFailure(key: string): void {
    this.getOrCreate(key).onFailure();
  }

  getCircuitState(key: string): CircuitState {
    return this.getOrCreate(key).getState();
  }

  resetCircuit(key: string): void {
    const breaker = this.breakers.get(key);
    if (breaker) {
      breaker.reset();
    }
  }

  isOpen(key: string): boolean {
    return !this.canExecute(key);
  }

  getStatus(): Array<{ modelId: string; failures: number; isOpen: boolean; state: string }> {
    return Array.from(this.breakers.entries()).map(([key, breaker]) => {
      const stats = breaker.getStats();
      const stateStr = stats.state === "half-open" ? "halfOpen" : stats.state;
      return {
        modelId: key,
        failures: stats.failures,
        isOpen: stats.state !== "closed",
        state: stateStr,
      };
    });
  }

  getStats(): Record<string, { state: CircuitState; failures: number; successes: number; lastFailure: number | null; lastStateChange: number }> {
    const result: Record<string, { state: CircuitState; failures: number; successes: number; lastFailure: number | null; lastStateChange: number }> = {};
    this.breakers.forEach((breaker, key) => {
      const stats = breaker.getStats();
      result[key] = {
        state: stats.state,
        failures: stats.failures,
        successes: stats.successes,
        lastFailure: stats.lastFailureTime || null,
        lastStateChange: stats.lastFailureTime || Date.now(),
      };
    });
    return result;
  }

  reset(key: string): void {
    this.breakers.delete(key);
  }

  async saveState(): Promise<void> {
    try {
      if (!db) return;
      for (const [key, breaker] of Array.from(this.breakers.entries())) {
        const stats = breaker.getStats();
        const stateStr = stats.state === "half-open" ? "halfOpen" : stats.state;
        await db.insert(cbTable).values({
          modelId: key,
          failures: stats.failures,
          lastFailure: stats.lastFailureTime,
          state: stateStr,
        }).onConflictDoUpdate({
          target: cbTable.modelId,
          set: { failures: stats.failures, lastFailure: stats.lastFailureTime, state: stateStr },
        });
      }
    } catch (err) {
      logger.warn("Failed to save circuit breaker state", { error: err instanceof Error ? err.message : String(err) });
    }
  }

  async loadState(): Promise<void> {
    try {
      if (!db) return;
      const rows = await db.select().from(cbTable);
      for (const row of rows) {
        const breaker = this.getOrCreate(row.modelId);
        await breaker.loadPersistedState({
          failures: row.failures,
          lastFailure: row.lastFailure,
          state: row.state,
        });
      }
      logger.info("Circuit breaker state loaded", { count: rows.length });
    } catch (err) {
      logger.warn("Failed to load circuit breaker state", { error: err instanceof Error ? err.message : String(err) });
    }
  }

  clear(): void {
    this.breakers.clear();
  }

  get size(): number {
    return this.breakers.size;
  }
}

export class CircuitOpenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CircuitOpenError";
  }
}

export const llmCircuitBreaker = new CircuitBreaker({
  failureThreshold: LIMITS.CIRCUIT_BREAKER_FAILURE_THRESHOLD,
  successThreshold: LIMITS.CIRCUIT_BREAKER_SUCCESS_THRESHOLD,
  timeout: TIMING.MEDIUM_TIMEOUT_MS,
});

export const circuitBreakerRegistry = new CircuitBreakerRegistry();
