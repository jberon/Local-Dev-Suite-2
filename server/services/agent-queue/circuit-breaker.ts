import { CircuitBreakerRegistry } from "../../lib/circuit-breaker";
import logger from "../../lib/logger";
import { BaseService } from "../../lib/base-service";

export class CircuitBreakerService extends BaseService {
  private registry: CircuitBreakerRegistry;

  constructor() {
    super("CircuitBreakerService");
    this.registry = new CircuitBreakerRegistry({
      failureThreshold: 5,
      successThreshold: 1,
      timeout: 60000,
      persist: true,
    });
  }

  isOpen(modelId: string): boolean {
    return this.registry.isOpen(modelId);
  }

  recordSuccess(modelId: string): void {
    this.registry.recordSuccess(modelId);
  }

  recordFailure(modelId: string): void {
    this.registry.recordFailure(modelId);
  }

  getStatus(): Array<{ modelId: string; failures: number; isOpen: boolean; state: string }> {
    return this.registry.getStatus();
  }

  reset(modelId: string): void {
    this.registry.reset(modelId);
    logger.info(`Circuit breaker reset for model ${modelId}`);
  }

  async saveState(): Promise<void> {
    return this.registry.saveState();
  }

  async loadState(): Promise<void> {
    return this.registry.loadState();
  }

  destroy(): void {}
}
