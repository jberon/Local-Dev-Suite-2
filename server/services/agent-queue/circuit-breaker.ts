import logger from "../../lib/logger";

type CircuitBreakerStateValue = "closed" | "open" | "halfOpen";

interface CircuitBreakerState {
  failures: number;
  lastFailure: number;
  state: CircuitBreakerStateValue;
}

export class CircuitBreakerService {
  private breakers = new Map<string, CircuitBreakerState>();
  private failureThreshold = 5;
  private resetTimeoutMs = 60000;

  isOpen(modelId: string): boolean {
    const state = this.breakers.get(modelId);
    if (!state) return false;

    if (state.state === "closed") return false;

    if (state.state === "open") {
      if (Date.now() - state.lastFailure > this.resetTimeoutMs) {
        state.state = "halfOpen";
        logger.info(`Circuit breaker HALF-OPEN for model ${modelId}, allowing one test request`);
        return false;
      }
      return true;
    }

    return false;
  }

  recordSuccess(modelId: string): void {
    const state = this.breakers.get(modelId);
    if (state) {
      if (state.state === "halfOpen") {
        logger.info(`Circuit breaker CLOSED for model ${modelId} after successful half-open test`);
      }
      state.failures = 0;
      state.state = "closed";
    }
  }

  recordFailure(modelId: string): void {
    let state = this.breakers.get(modelId);
    if (!state) {
      state = { failures: 0, lastFailure: 0, state: "closed" };
      this.breakers.set(modelId, state);
    }

    state.failures++;
    state.lastFailure = Date.now();

    if (state.state === "halfOpen") {
      state.state = "open";
      logger.warn(`Circuit breaker re-OPENED for model ${modelId} after half-open test failure`);
      return;
    }

    if (state.failures >= this.failureThreshold) {
      state.state = "open";
      logger.warn(`Circuit breaker OPEN for model ${modelId} after ${state.failures} failures`);
    }
  }

  getStatus(): Array<{ modelId: string; failures: number; isOpen: boolean; state: CircuitBreakerStateValue }> {
    return Array.from(this.breakers.entries()).map(([modelId, state]) => ({
      modelId,
      failures: state.failures,
      isOpen: state.state !== "closed",
      state: state.state,
    }));
  }

  reset(modelId: string): void {
    this.breakers.delete(modelId);
    logger.info(`Circuit breaker reset for model ${modelId}`);
  }
}
