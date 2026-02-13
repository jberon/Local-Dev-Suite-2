import logger from "./logger";
import { getErrorMessage } from "./errors";

export interface Destroyable {
  destroy(): void;
}

export interface PressureReliefCapable {
  releasePressure(level: "warn" | "critical"): number;
}

export function isPressureReliefCapable(obj: unknown): obj is PressureReliefCapable {
  return typeof obj === "object" && obj !== null && typeof (obj as PressureReliefCapable).releasePressure === "function";
}

interface RegisteredService {
  name: string;
  instance: Destroyable;
  registeredAt: number;
}

class ServiceRegistry {
  private services: Map<string, RegisteredService> = new Map();

  register(name: string, instance: Destroyable): void {
    if (this.services.has(name)) {
      logger.warn("Service already registered, replacing", { name });
    }
    this.services.set(name, {
      name,
      instance,
      registeredAt: Date.now(),
    });
  }

  unregister(name: string): void {
    this.services.delete(name);
  }

  get(name: string): Destroyable | undefined {
    return this.services.get(name)?.instance;
  }

  destroyAll(): void {
    const entries = Array.from(this.services.entries());
    for (const [name, { instance }] of entries) {
      try {
        instance.destroy();
        logger.info(`Service destroyed: ${name}`);
      } catch (e: unknown) {
        logger.error(`Failed to destroy service: ${name}`, { error: getErrorMessage(e) });
      }
    }
    this.services.clear();
  }

  releasePressure(level: "warn" | "critical"): number {
    let totalFreed = 0;
    for (const [name, { instance }] of Array.from(this.services.entries())) {
      if (isPressureReliefCapable(instance)) {
        try {
          const freed = instance.releasePressure(level);
          if (freed > 0) {
            logger.info(`Pressure relief: ${name} freed ${freed} entries`, { level });
            totalFreed += freed;
          }
        } catch (e: unknown) {
          logger.warn(`Pressure relief failed for ${name}`, { error: getErrorMessage(e) });
        }
      }
    }
    return totalFreed;
  }

  getRegisteredNames(): string[] {
    return Array.from(this.services.keys());
  }

  getCount(): number {
    return this.services.size;
  }
}

export const serviceRegistry = new ServiceRegistry();
